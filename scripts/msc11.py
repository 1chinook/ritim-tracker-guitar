"""Generate the Polar White instrument. Run blender -b -t 4 -P scripts/msc11.py."""
import math as m
from pathlib import Path
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root / "dist" / "msc11"
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = .001
pi = m.pi


def material(name, color, metal=0, rough=.32):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    mat.diffuse_color = (*color, 1)
    for k, v in [("Base Color", mat.diffuse_color), ("Metallic", metal), ("Roughness", rough)]:
        shader.inputs[k].default_value = v
    return mat


white = material("Polar white lacquer", (.94, .94, .92), 0, .19)
guard = material("Ivory ABS", (.84, .82, .75))
cream = material("Bone", (.99, .94, .79))
chrome = material("Chrome", (.75, .78, .85), .94, .20)
steel = material("Nickel silver", (.59, .56, .51), .78, .29)
ink = material("Graphite", (.012, .011, .009))
maple = material("Maple", (.75, .41, .15), 0, .39)
grain = material("Maple streak", (.55, .27, .08))
dark = material("Steel shadow", (.09, .09, .085), .7)


def finish(obj, name, mat, bevel=0):
    obj.name = name
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Edge radius", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.harden_normals = True
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def box(name, loc, size, mat, bevel=.4, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.z = angle
    return finish(obj, name, mat, bevel)


def disk(name, x, y, z, r, height, mat, bevel=.2, count=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=count, radius=r, depth=height, location=(x,y,z))
    return finish(bpy.context.object, name, mat, bevel)


def rod(name, a, b, r, mat):
    a, b = Vector(a), Vector(b)
    obj = disk(name, *((a+b)/2), r, (a-b).length, mat, 0, 12)
    obj.rotation_euler = (b-a).to_track_quat("Z","Y").to_euler()
    return obj


def shape(name, outline, z, thickness, radius, mat):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "2D"
    data.resolution_u = 8
    data.fill_mode = "BOTH"
    data.extrude = thickness/2-radius
    data.bevel_depth = radius
    data.bevel_resolution = 5
    spline = data.splines.new("BEZIER")
    spline.bezier_points.add(len(outline)-1)
    for p, (x,y) in zip(spline.bezier_points,outline):
        p.co = x,y,0
        p.handle_left_type = p.handle_right_type = "AUTO"
    spline.use_cyclic_u = True
    obj = bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location.z = z
    return finish(obj,name,mat)


def screw(x,y,z):
    disk("Screw",x,y,z,2.15,1.1,chrome)
    for a in (.32,1.89):
        box("Phillips",(x,y,z+.56),(3,.47,.14),dark,0,a)


def text(word,loc,size,mat,angle=0):
    bpy.ops.object.text_add(location=loc)
    obj = bpy.context.object
    obj.data.body = word
    obj.data.size = size
    obj.data.extrude = .05
    obj.data.align_x = "CENTER"
    obj.rotation_euler.z = angle
    finish(obj,word,mat)


shape("MSC11 body",[(8,0),(22,92),(66,138),(125,151),(193,132),(261,102),
 (304,100),(399,124),(451,117),(467,99),(450,87),(402,76),(369,50),
 (370,26),(392,15),(393,-18),(369,-31),(340,-54),(351,-76),(388,-94),
 (403,-112),(376,-123),(313,-112),(250,-99),(170,-143),(108,-152),(46,-128),(16,-80)],-21,42,7,white)
plate=[(194,33),(207,55),(276,76),(319,88),(401,109),(436,106),(391,85),
 (361,57),(359,28),(352,25),(352,-26),(336,-43),(333,-70),(300,-94),
 (243,-94),(196,-115),(151,-124),(139,-108),(169,-68),(194,-39)]
shape("Pickguard edge",plate,1,1.75,.65,ink)
shape("White pickguard",plate,2,1.65,.56,guard)
for x,y in [(202,43),(274,71),(347,91),(426,105),(355,47),(333,-38),(319,-76),(258,-86),(151,-114),(191,-51)]:
    screw(x,y,3)
# Rounded neck profile and tapered fretboard.
neck = [(352,27.5),(830,21),(830,-21),(352,-27.5)]
def taper(name, verts, lo, hi, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x,y,z) for z in (lo,hi) for x,y in verts],[],
        [(0,1,2,3),(7,6,5,4)]+[(i,i+4,(i+1)%4+4,(i+1)%4) for i in range(4)])
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    finish(obj,name,mat,1)
# The C profile meets the flat underside of the fingerboard.
profile = [(m.cos(pi*i/24), -m.sin(pi*i/24)) for i in range(25)]
mesh = bpy.data.meshes.new("C profile")
mesh.from_pydata([(x,w*y,4+19*z) for x,w in [(352,27.5),(830,21)] for y,z in profile],[],
    [tuple(range(25)),tuple(reversed(range(25,50)))]+
    [(i,25+i,25+(i+1)%25,(i+1)%25) for i in range(25)])
obj = bpy.data.objects.new("C profile",mesh)
scene.collection.objects.link(obj)
finish(obj,"Maple neck",maple)
taper("22 fret fingerboard",neck,4,10,maple)
for j in range(15):
    y = (j-7)*2.7
    rod("Wood grain",(360,y,10),(826,y*.92+.6*m.sin(j),10),.075,grain)
def fret(n):
    return 182+648*2**(-n/12)
for n in range(1,23):
    x = fret(n)
    w = 20.8+(830-x)*.013
    rod(f"Fret {n:02}",(x,-w,10),(x,w,10),1.18,chrome)
    if n in (3,5,7,9,12,15,17,19,21):
        for y in ([-10,10] if n==12 else [0]):
            disk("Dot",(fret(n-1)+x)/2,y,10.06,3.1,.18,ink,0)
box("Bone nut",(831,0,11),(4,42,5),cream)
shape("Headstock",[(824,17),(853,24),(970,40),(991,36),(1000,13),(985,-4),
 (953,-5),(916,-24),(888,-33),(862,-21),(828,-17)],-4,15,2,maple)
text("MOOER",(911,-6,3.55),16,ink,.12)
text("MSC11 PRO",(962,6,3.55),5,ink,.12)
for i in range(6):
    x,y=858+i*23,20+i*2.5
    disk("Washer",x,y,4,7,1,steel)
    disk("Hex nut",x,y,6,5.8,3,chrome,.25,6)
    disk("Post",x,y,9,3,7,chrome)
    box("Tuner",(x,y,-17),(17,19,12),chrome,3)
    rod("Stem",(x,y,-16),(x,y+21,-16),2.4,chrome)
    box("Key",(x,y+23,-16),(16,6,12),chrome,2.8,.12)
    sy=26-i*10.4
    ny=17.5-i*7
    rod("String",(182,sy,15),(830,ny,13.5),.58-.08*i,chrome)
    rod("String",(830,ny,13.5),(x,y-2.75,10),.58-.08*i,steel)
# HSS
for x in (223,241,282,330):
    box("Pickup shadow",(x,0,4),(19,84,3),ink,1.4)
    box("Coil",(x,0,7.6),(18,82,8),guard if x<260 else white,3.7)
    for j in range(6):
        disk("Pole",x,25-j*10,11.7,2.65,.9,steel)
    for y in (-44,44):
        screw(x,y,3.3)
box("MVT-1",(174,0,3),(39,78,6),chrome,2)
for i in range(6):
    y=26-i*10.4
    box("Saddle",(177+i*.8,y,10),(20,9,8),steel,1)
    rod("Adjustment",(154,y,9),(172,y,9),1.8,chrome)
    screw(190,y,6.4)
    for dy in (-3,3):
        disk("Grub screw",179,y+dy,14,1,1,dark,0,8)
for i,(x,y) in enumerate([(242,-59),(204,-80),(166,-104)]):
    disk("Skirt",x,y,6,13,6,cream,.65,44)
    disk("Control",x,y,13,9,12,white,1,44)
    text("TONE" if i else "VOL",(x,y-1,19.1),4.7,ink)
    for k in range(11):
        a = k*.46-.7
        box("Dial mark",(x+11*m.cos(a),y+11*m.sin(a),9.1),(2,.55,.25),ink,0,a)
box("Five way",(280,-68,3),(49,3,1),ink,.3,.64)
rod("Blade",(288,-62,3),(293,-58,16),1.45,chrome)
box("Switch",(295,-56,19),(10,6,12),cream,2,.64)
for x,y in [(257,-85),(303,-51)]:
    screw(x,y,3)
for r,z,mat in [(19,1,chrome),(15,2,dark),(11,3,steel)]:
    jack=disk("Jack plate",106,-71,z,r,2,mat,.6,44)
    jack.scale.x=1.94
    jack.rotation_euler.z=.47
disk("Jack socket",118,-65,5,7,4,chrome)
disk("Output",118,-65,7,4,.8,ink)
for x,y in [(78,-85),(134,-57)]:
    screw(x,y,2)
box("Neck plate",(360,0,-43),(52,60,3),chrome,1)
box("Tremolo cavity",(153,0,-43),(132,85,2),guard,.8)
for i in range(6):
    disk("String access",180,25-10*i,-44,3,1,ink)
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.cycles.use_denoising=True
scene.render.film_transparent=True
scene.render.resolution_x=2000
scene.render.resolution_y=670
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new("Studio")
scene.world.color=(.4,.43,.47)
scene.view_settings.view_transform="AgX"
scene.view_settings.look="AgX - Medium High Contrast"
def point(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()
for pos,power,w,h in [((380,380,580),5800000,800,200),((700,-260,440),2350000,570,75),((-100,0,150),1450000,330,110)]:
    bpy.ops.object.light_add(type="AREA",location=pos)
    lamp=bpy.context.object
    lamp.data.shape="RECTANGLE"
    lamp.data.energy=power
    lamp.data.size=w
    lamp.data.size_y=h
    point(lamp,(380,0,0))
bpy.ops.object.camera_add(location=(514,-370,1650))
scene.camera=bpy.context.object
point(scene.camera,(505,0,0))
scene.camera.data.type="ORTHO"
scene.camera.data.ortho_scale=1035
scene.camera.data.clip_end=5000
scene.render.filepath=str(out/"polar.png")
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/"Mooer-MSC11-Polar.blend"),compress=True)
# Bake the web copy only after saving the editable scene.
for ob in scene.objects:
    ob.select_set(ob.type in {"MESH","FONT","CURVE"})
bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
obj = bpy.context.object
obj.name = "MSC11 Pro Polar White"
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
obj.scale = (.001,)*3
bpy.ops.export_scene.gltf(filepath=str(out/"polar.glb"),export_format="GLB",
    export_cameras=False,export_lights=False,export_yup=True,use_selection=True)
obj.scale = (1,)*3
bpy.ops.render.render(write_still=True)

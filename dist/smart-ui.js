export const tr = (a, b) =>
  globalThis.document?.documentElement.lang === "en" ? b : a;
export function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}
export function button(label, action) {
  const b = el("button", label);
  b.type = "button";
  b.onclick = action;
  return b;
}
export function field(label, control) {
  const node = el("label", label + " ", "sp-field");
  node.append(control);
  return node;
}
export function select(pairs, value) {
  const s = el("select");
  for (const [id, label] of pairs) s.add(new Option(label, id));
  s.value = String(value);
  if (s.selectedIndex < 0) s.selectedIndex = 0;
  return s;
}
export function number(value, min, max, step = 1) {
  return Object.assign(el("input"), { type: "number", min, max, step, value });
}
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
const activity = "ritim.smart.activity.v1";
export function wins() {
  const list = read(activity, []);
  return Array.isArray(list)
    ? list
        .filter(
          (x) =>
            /^\d{4}-\d\d-\d\d$/.test(x?.day) &&
            [x.notes, x.rhythm].every(
              (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1000000,
            ),
        )
        .slice(-366)
    : [];
}
export function win(kind) {
  if (!["notes", "rhythm"].includes(kind)) return;
  const list = wins(),
    d = new Date(),
    day = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  let item = list.find((x) => x.day === day);
  if (!item) {
    item = { day, notes: 0, rhythm: 0 };
    list.push(item);
  }
  item[kind]++;
  return save(activity, list.slice(-366));
}

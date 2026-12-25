;; One pair of adjacent lags per vector. Each lane accumulates in sample order.
(module
  (memory (export "memory") 1)
  (func (export "pair") (param $lag i32) (param $end i32)
    (local $x i32) (local $d v128) (local $sum v128)
    (loop $next
      (local.set $d
        (f64x2.sub
          (f64x2.splat (f64.promote_f32 (f32.load offset=16 (local.get $x))))
          (f64x2.promote_low_f32x4
            (v128.load64_zero offset=16 (i32.add (local.get $x) (local.get $lag))))))
      (local.set $sum (f64x2.add (local.get $sum) (f64x2.mul (local.get $d) (local.get $d))))
      (local.set $x (i32.add (local.get $x) (i32.const 4)))
      (br_if $next (i32.lt_u (local.get $x) (local.get $end))))
    (v128.store (i32.const 0) (local.get $sum))))

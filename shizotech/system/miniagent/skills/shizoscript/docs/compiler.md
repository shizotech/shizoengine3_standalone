# Compiler notes: in-place string append (`s += <expression>`)

Issue #950 point 1: the VM copied the whole target string on every `s += <expression>` because the
fast path (`SHZ_ASM_BINOP_FUSED`) only accepted a string literal or a plain variable as the right
operand, and the generic `SHZ_ASM_ADD` built a new string each time.

## What the compiler does now

- A plain local / parent / global string target and a right-hand expression that does not write the
  target use `SHZ_ASM_BINOP_FUSED` with `SHZ_FUSED_OPERAND_STACK`: the right side is evaluated into
  the operand stack, then appended in place to the unique target string. The generic
  `SHZ_ASM_ADD` follows as the fallback when the target is not a uniquely held string or the right
  value is not a string / int / float.
- `std.string(...)` is treated as a pure builtin call (`shz_ast_is_std_string_call`): it reads its
  arguments and writes no variable, so `s += std.string(i)` also appends in place.
- Right-hand sides that may write the target (a call, assignment, `++`/`--`) still take the generic
  compound-assignment path with a value copy, so the old target value is used as required by #929.

## Verification

`_testing/string_append_expression_950.shio` checks `s += a + b`, `s += std.string(i)` and
`s += i + ","` at 200k appends, plus value, reference and "right side writes target" semantics.
The existing `_testing/string_append_linear.shio` still passes.

## Left open (from #950)

- Member / element / reference targets (`o.s += expr`, `r += expr`) still use the generic path and
  can be quadratic. The same "target is a uniquely held string" check could be added to the generic
  compound-assignment path.
- Every string argument of a script function call is still deep-copied (#950 point 2).
- String literals are still materialised on every execution (#950 point 3), and comparisons against
  string literals are not fused.

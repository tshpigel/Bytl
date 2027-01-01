# Bytl <img src="https://github.com/tshpigel/Bytl/blob/main/bytl.png" alt="Bytl Icon" title="Bytl Icon" align="right" width="100px" height="100px">

#### A S2S compiler for a non-OO esoteric programming language made purely in TypeScript Deno

## Setup
For MacOS/Linux: open Terminal and run the following commands
```sh
git clone https://github.com/tshpigel/Bytl.git
cd Bytl/installs
bash install.sh
```

For Windows: open PowerShell and run the following commands
```ps1
git clone https://github.com/tshpigel/Bytl.git
cd Bytl/installs
.\install.ps1
```

Once setup, you can run `bytl filename <l | p | e/c>?` (no `.bytl` or `.bt` extension required): the `l` option prints the output of the lexer, `p` for the parser, and either `e` or `c` will run the full compiler and emit the TypeScript output file (choose no option to compile and execute with no printed outputs from the lexer and parser).

For example, running `bytl example l` will show the TypeScript lexer output of `example.bytl` in the same directory, but `bytl example` will just run the file.

## Mini Tutorial
### Assignment is similar to C/Java with some additions
```
int x = 5
^^ x is mutable

int.immute y = 10
^^ y is constant via the "immute" kinetic type (ktype)

vect[num] v = [1 2 3 4 5]
^^ vect is an encapsulating type (etype) meaning it can take "encapsulated" types via square brackets
```
`^^` are single line comments and backticks are for multi-line comments and no delimiter is required but you can separate two statements with `\\`

The whole type before a name is specified is classified as a "complex type"

### Procedure types can be more complex
```
proc[bool].lhs(num value)<num lower num upper> between = (
  rn value >= lower & value <= upper
)
^^ 'rn' (return) is optional for single statement procedures

`
  'proc[bool].lhs(num value)' --> returns a boolean + has the 'lhs' functional ktype which takes in a left hand side argument that is the value
  '<num lower num upper>' --> first two arguments (no commas) are the lower and upper bounds for the between procedure
`

>> 3 _between 2 7
^^ prints true because 3 is between 2 and 7 (procedure calling must have an underscore glued ie '_procedure' not '_ procedure')
```

### Relatives and context
```
int x = 5
>> x
>> glob : x # value
^^ both print 5

:: math
  # pi 3.14159265 num
  # c 3*10^8
  _ sqrt proc[num]<num x> ( x ^ 0.5 )
  ^^ after the member name order of type and value doesn't matter, also type is optional and can be inferred
  \: physics
    _ massEnergy proc[num]<num mass> ( mass * ;<-#c ^ 2 )
  ;
::
>> math # pi
>> glob : math # pi
^^ both print pi

>> math _ sqrt 4
>> math:physics _ massEnergy 2
^^ prints 2 and 2c^2
```
Relatives are similar to JS objects, but require more specificity; in JS you can access objects like `object.property`, but in Bytl the accessor depends on the type of value being accessed: `#` for values, `_` for methods (must not be glued ie `relative _ method`), `:` for sub-relatives. `glob` is the global relative that the entire program is within and when a variable is created in the global scope, `glob` gains a new sub relative representing that variable which has a `value` property of its value. The `:: math ... ::` code shows an introduction to creating relatives which will be explained in greater depth later. Context can be thought of as a programmed representation of scope which is accessible using `;` (accesses the current context and `<-` is the 'de-context' operator which goes back one outer scope as in the example above `;` is within `math : physics` but `<-` goes out of `physics` to `math` which allows `c` to be accessed)

### Brief overview of the primitive type hierarchy

- Number: `num` --> `int` `dec` `uom`*
- String of Characters: `sc` --> `char`
- Array: `arr` --> `vect` `coll` `assoc`*
- Procedure: `proc` --> `fnc` `alg` `anon`
- Ambiguous: `ambg` --> `uni`
- Special: `special` --> `rgx` `cmacro` `uom`*
- Relative: `rel` --> `assoc`*
- Boolean: `bool`
- Value: `val`

*These types have more than one parent type making it a merged type (mtype), defined by the compiler

Unintuitive types: 
- `special` literals are defined by special blocks (ie `rgx number = r{ \d+(\.\d+)? }`) where the character before the curly braces define which type of block should be parsed
  - `uom` stands for unit-of-measurement and `u{ 3kg + 7kg }` is a valid expression
- `assoc` is an association, which is like an extended version of a hash map eg
```
assoc[int @bool @char.cannil] isCurvy = [:
##  id check  letter
    0  false  nil
    1  false  'A'
    2  true   'B'
    3  true   'C'
    4  true   'D'
    5  false  'E'
:]
```
The `##` line is the label row and only necessary if no keys (`@type`) are specified: `isCurvy @ [true 'B']` gives the same as `isCurvy @ [lack 'B']` (`lack` is skipped and represents a lack of code) and gives `[[2 true 'B']]`, and `isCurvy @ false` is the same as `isCurvy @ [false lack]` and gives `[[0 false nil] [1 false 'A'] [5 false 'E']]`, while `isCurvy # id` gives `[: 0 1 2 3 4 5 :]` and the same goes for the other labels

- `proc` subtypes are as follows: `fnc` is void and cannot return, `alg` is the opposite and must return, and `anon` is an anonymous procedure represented by `{...}` instead of `(...)`, similar to Python's lambda eg `anon sqrt = { $ ^ 0.5 }` is valid as types are inferred and `$` represents the first argument (`$$` is the second, `$$$` is the third etc, but `$n` is also valid ie `$4` is equivalent to `$$$$`)
  - Complex types can also take an `anon` to further type check a value (called a value filter) eg `int{$ >= 10} x = 12` would error if `x` was less than 10
- `ambg` is similar to `val` but `ambg` can be any value while `val` must keep the same parent type ie `ambg a = 5 \\ a = "tree"` is valid but using `val` instead of `ambg` in this case would error, though `val v = 5 \\ v = 5.2` is valid
  - `uni` is a type union that takes in encapsulated types which allow the variable's value to be (`ambg` is essentially just `uni[*]`) ie `uni[int sc] x = 5 \\ x = "tree"` is valid but `x = true` would error because `x` can only be `int` or `sc`
- `rel` represents the literal for a relative eg `rel r = \: # x 5 ;`


### Creating relatives
...

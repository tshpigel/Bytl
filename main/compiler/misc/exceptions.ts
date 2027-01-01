import { lookAheadReg } from "./general/looks.ts";
import { fname } from "../process/lexer.ts";

export const ExcArgs = (exc: string, ...args: string[]) => { // replace all placeholders with arguments
    let final = exc; // final output
    let rc = 0; // replace count
    while(final.includes("¬")) {
        final = final.replace("¬", args[rc++]); // replace placeholder with proper argument and add to replace count
    }
    return final;
};

export enum Exceptions {
    UnknownLiteral = "Unknown literal '¬'",
    UnreachableIndex = "Unreachable '¬' in '¬' at index '¬'",
    NonArrayIndexing = "Invalid indexing with '¬' as its type is a '¬' instead of an array",
    SingleQuotedString = "Invalid character length within single quotes",
    DoubleQuotedCharacter = "Character variable with double quotes",
    NonNillable = "Variable '¬' cannot be nil, the 'cannil' ktype is required to allow this",
    PathInexistent = "Path ¬ does not exist",
    InexistentKtype = "Kinetype '¬' does not exist",
    UnapplicableKtype = "Kinetype '¬' only applies to these types and their subtypes: '¬'",
    DuplicateVarName = "Variable name '¬' is already in use",
    InexistentVariable = "Variable '¬' does not exist or is out of scope",
    IncompatibleType = "'¬' type is not compatible with '¬' type",
    RequiredType = "Variable '¬' must be associated with a data type if not previously initialized",
    ExpectedToken = "¬ token expected after '¬' but got '¬'",
    UnexpectedArgument = "Expected argument of type '¬' but got '¬'",
    InaccessibleAssociation = "Association '¬' has 0 keys, at least 1 is required",
    AssociationKeySurplus = "Association '¬' has ¬ key slots, but the query gave ¬ keys",
    IllegalAssociationKey = "Non-associations cannot have keyed encapsulating types",
    InvalidAssociationEntry = "Each association entry must match the original type signature: '¬' (length ¬)",
    DuplicateAssociationKey = "Association key '¬' is already in use",
    DuplicateAssociationLabel = "Association label '¬' is already in use",
    InvalidRegExp = "Regular expression '¬' is invalid",
    ImmutableAlteration = "Immutable variable '¬' cannot be altered",
    IllegalCast = "Variable '¬' of type '¬' cannot be casted to type '¬'",
    InvalidForIteration = "For loop iteration value must be a positive integer, or a variable/expression valuing one",
    UnexpectedToken = "Unexpected token '¬' in '¬'",
    NonEncapsulatingType = "'¬' type is not an encapsulating type and therefore cannot hold encapsulated types",
    MacroExpression = "Code macros cannot be part of an expression",
    MultiTypedVariable = "A variable cannot have multiple types, consider using a union instead",
    Redeclaration = "Variable '¬' cannot be redeclared with neither a value nor a type",
    InvalidEncapsulationCreation = "Invalid encapsulation statement within relative creation",
    InvalidVector = "A vector can only contain elements of its specified encapsulated types",
    InvalidCollection = "A collection must comprise of at least one element of each specified encapsulated type",
    InvalidArray = "An array must comprise of at least one element of one of its specified encapsulated types",
    InvalidSequence = "A sequence must comprise of 3 elements: an initial value, an incremental value, and an iteration value, optionally an ending value",
    InvalidUnion = "A union must comprise of at least 1 element typed to each specified encapsulated type, the same as a vector",
    InvalidVarName = "A variable cannot have the same name as a special keyword",
    InvalidExpression = "A value of type '¬' cannot ¬ a value of type '¬'",
    InvalidTernary = "A ternary must contain a condition and two expressions",
    AmbiguousExpression = "Expression could either return '¬' or '¬'",
    InvalidLhsSignature = ".lhs() procedures cannot take an optional argument",
    MultipleLhsArguments = "Procedure '¬' takes ¬ left-hand arguments, only calls with 1 are supported",
    ReservedProcedureName = "Procedure name '¬' is reserved: all-caps names are casting procedures",
    InexistentRelativeMember = "Relative '¬' has no ¬ named '¬'",
    // AmbiguousMember = "Member '¬' comes from several parents of '¬', define it again there",
    AbstractType = "Type '¬' is abstract: values can be passed to it as arguments, but it can't be the type of a variable",
    FunctionalType = "'¬' is a functional type: nothing has its type, so it can't be the type of a variable or an argument",
    DuplicateRelativeMember = "Relative '¬' already has a member '¬', use '::=' to redefine it",
    MissingRelativeMember = "Relative '¬' has no member '¬' to redefine, use '::+' to add it",
    MemberSignatureMismatch = "Member '¬' of '¬' has to keep its type when it is redefined",
    RelativeExtensionScope = "A relative can only be extended at the top level of a file",
    AttemptedSourceAltering = "The 'source' layer can only be written to in source.bytl",
    RelativeExtensionSignature = "'¬' was made with reference value '¬', an extension can only repeat it as written, got '¬'",
    OpaqueWithoutRef = "'¬' has no reference value, so there is nothing for '::!' to hide",
    OpaqueRelative = "'¬' is opaque: its value can't be used as a '¬', only through the members of '¬'",
    // NonRTypeReference = "'¬' is not a reference type and therefore cannot be assigned or parameterized",
    MissingEncapsulatedType = "'¬' needs a type for its encapsulated type '¬'",
    ExtraEncapsulatedType = "The '¬' relative takes ¬ encapsulated type(s)",
    InapplicableArguments = "'¬' is not a procedure type, so it takes no arguments",
    NonRelativeVariable = "'¬' is not a variable of a relative",
    ValuelessFtypeMember = "'¬' needs a value: a relative without a reference value can't leave a property empty",
    ContextMismatch = "'¬' was written for '¬', not for '¬'",
    UnclosedBracket = "Opening bracket '¬' was left unclosed",
    ReturnOutsideProcedure = "'rn' can only be used inside a procedure",
    ReturnInFunction = "A function returns nothing: only a bare 'rn' is allowed",
    MissingReturnValue = "This procedure returns a .\\cannil '¬', therefore 'rn' needs a non-nil value",
    ReservedRelativeName = "'¬' is in capitals, which is the name of the casting procedure of a reference type",
    AmbiguousCastName = "'¬' and '¬' only differ in case, so they would have the same casting procedure",
    RelativeAsValue = "'¬' is a relative: it can only be accessed with #, _, or :",
    ExceededGlobContext = "You cannot decontext from 'glob', there is no outside context",
    NonVarRefArgument = "'¬' is passed by reference (*), so its argument has to be a variable",
    RecursiveWithoutRecur = "'¬' calls itself, so it needs the '.recur' ktype",
    SelfOutsideAnon = "'$' stands for an argument, so it can only be used inside '{...}' (an anon literal)",
    AnonMismatch = "'{...}' is an anon: it can only be given to 'anon' or 'proc', and an 'anon' can only be given '{...}'",
    DuplicateState = "The state '$¬' already exists",
    InexistentState = "There is no state '$¬' to go to from here (only states of this block, or the ones around it, in the same context)",
    RegressForward = "'$¬' comes after this, but regress can only go back to a state that was already passed; use 'jump $¬' to skip forward",
    DuplicateDefault = "Only one default per switch statement is permitted",
    InvalidCaseComparator = "If specified, a case comparator must be of type 'anon[bool]' or 'alg[bool]'"
}

export enum Suggestions {
    Redeclaration = "Consider using 'Coerce' or simply reassigning '¬'"
}

function strRep(char: string, count: number): string {
    return Array(count).fill(char).join('');
}

export function exception(excType: keyof typeof Exceptions, args: string[], l: number, c: number, file: string, step: 'Lex' | 'Pars' | 'Emitt' | 'Typ', rgx = /[^\W_]/): never {
    if(!Object.keys(Exceptions).includes(excType)) throw Error("Unidentifiable Error " + excType);
    console.log(`%c${excType + ` ${step}ing Exception`} %c[exc #${Object.keys(Exceptions).findIndex(e => e === excType)}]: %c${ExcArgs((Exceptions as Record<string, string>)[excType], ...args)}`, "color:red;font-weight:bold;font-size:30px;", "color:darkblue;", "color:#ff7675;");
    console.log(`   %cat [ %cfile://${Deno.cwd().replace(/\s/g, '%20') + `/%c${fname}`}%c:%c${l}%c:%c${c + 1} %c]`, "font-weight:bold;", "color:magenta;", "font-weight:bold;color:magenta;", "", "color:yellow;", "", "color:yellow;", "font-weight:bold;");
    const line: string = file.split('\n')[l - 1] ?? '';
    const excepted: string = lookAheadReg(line, rgx, c).join(''); 
    const excLen: number = excepted.length;
    const [beforelen, afterlen] = [line.slice(0, c), line.slice(c + excLen)].map(e => e.length);
    console.log(`\n      ${line}`);
    console.log("      " + strRep(" ", beforelen) + `%c${strRep("^", excLen)}` + strRep(" ", afterlen), "color:red;outline:black;");
    return Deno.exit(1);
}

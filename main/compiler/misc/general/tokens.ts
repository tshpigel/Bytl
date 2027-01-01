export enum TokenType {
    ValDT = 'ValueDataType',
    Plus = 'Plus',
    Asterisk = 'Asterisk',
    ForwardSlash = 'ForwardSlash',
    Backslash = 'Backslash',
    AssignOper = 'AssignmentOperator',
    RightSquareBracket = 'RightSquareBracket',
    LeftSquareBracket = 'LeftSquareBracket',
    Literal = 'Literal',
    String = 'String',
    LineBrk = 'LineBreak',
    LineEnder = 'LineEnder',
    PrOvd = 'PrintOverride',
    AmbDT = 'AmbiguousDataType',
    ArrDT = 'ArrayDataType',
    VectDT = 'VectorDataType',
    CollDT = 'CollectionDataType',
    JSONDT = 'JSONDataType',
    LocalDT = 'LocalizeDataType',
    StringDT = 'StringDataType',
    NumDT = 'NumberDataType',
    IntDT = 'IntegerDataType',
    DecDT = 'DecimalDataType',
    CharDT = 'CharacterDataType',
    FncDT = 'FunctionDataType',
    AlgDT = 'AlgorithmDataType',
    UniDT = 'UnionDataType',
    BoolDT = 'BooleanDataType',
    ResDT = 'ResourceDataType',
    CmacDT = 'CodeMacroDataType',
    IODT = 'InputOutputStreamDataType',
    ProcDT = 'ProcedureDataType',
    AssocDT = 'AssociationDataType',
    RgxDT = 'RegexDataType',
    RelDT = 'RelativeDataType', 
    GhostDT = 'GhostDataType', 
    CmplxDT = 'ComplexDataType', 
    DtypeDT = 'DtypeDataType', 
    FtypeDT = 'FtypeDataType', 
    RtypeDT = 'RtypeDataType', 
    SpecDT = 'SpecialDataType', 
    UomDT = 'UnitOfMeasurementDataType', 
    AnonDT = 'AnonymousDataType',
    Input = 'InputDataType',
    KtypeChain = 'KineticTypeChain',
    Context = 'Context',
    FullContext = 'FullContext',
    ProcAccess = 'ProcedureAccess',
    Lambda = 'Lambda',
    And = 'And',
    Or = 'Or',
    Self = 'SelfParameter',
    Exclamation = 'Exclamation',
    DeContext = 'DeContext',
    Special = 'Special',
    LeftAngleBracket = 'LeftAngleBracket',
    RightAngleBracket = 'RightAngleBracket',
    Comma = 'Comma',
    BaseKtypeRef = 'BaseKineticTypeReference',
    MultiArgs = 'MultipleArguments',
    AtSymbol = 'AtSymbol',
    Unary = 'UnaryOperator',
    InfArg = 'InfiniteArguments',
    QuestionMark = 'QuestionMark',
    OptParam = 'OptionalParameter',
    ValAcc = 'ValueAccess',
    ObjAcc = 'ObjectAccess',
    CollDTCreate = 'CollectionDatatypeCreation',
    Hyphen = 'Hyphen',
    If = 'IfStatement',
    ElseIf = 'ElseIfStatement',
    Else = 'ElseStatement',
    Switch = 'SwitchStatement',
    Case = 'SwitchCase',
    Def = 'DefaultCase',
    GTE = 'GreaterThanOrEqualTo',
    LTE = 'LessThanOrEqualTo',
    GTCase = 'GreaterThanSwitchCase',
    GTECase = 'GreaterThanOrEqualToSwitchCase',
    LTCase = 'LessThanSwitchCase',
    LTECase = 'LessThanOrEqualToSwitchCase',
    DVSCase = 'DivisibleBySwitchCase',
    PROCase = 'ReturnsTrueinProcedureSwitchCase',
    Glob = 'Global',
    Event = 'Event',
    Mute = 'SetMutable',
    Return = 'ProceduralReturn',
    Dtype = 'DatatypeReturn',
    Ktype = 'KineticTypeReturn',
    KtypeVal = 'KineticTypeValue',
    MacVar = 'MacroVar',
    Args = 'ProcedureArguments',
    IsNil = 'IsNil',
    Set = 'Set',
    Tab = 'Tab',
    Enable = 'FileEnable',
    Send = 'FileSend',
    Infer = 'Infer',
    Strict = 'Strict',
    That = 'That',
    Apply = 'ApplyModifier',
    Alias = 'ApplyAlias',
    Expunge = 'ExpungeVariableFromMemory',
    Augment = 'Augment',
    Coerce = 'CoerceValue',
    Serialize = 'Serialize',
    ScCast = 'StringCasting',
    ArrCast = 'ArrayCasting',
    CharCast = 'CharacterCasting',
    IntCast = 'IntegerCasting',
    BoolCast = 'BooleanCasting',
    Code0 = 'ProgramExitCode0',
    Number = 'Number',
    Char = 'Character',
    Bool = 'Boolean',
    Nil = 'Nil',
    Lack = 'Lack',
    Nothing = 'Nothing',
    Resource = 'Resource',
    Comment = 'Comment',
    RegExp = 'RegularExpression',
    IOStream = 'IOStream',
    Procedure = 'Procedure',
    Association = 'Association',
    Array = 'Array',
    Proc = 'Procedure',
    Block = 'Block',
    EBlock = 'EscapedBlock',
    CurlyBlock = 'CurlyBlock',
    AssocBlock = 'AssociationBlock',
    MultiLineComment = 'MultiLineComment',
    Continue = 'Continue',
    SystemC = 'SystemofConditionals',
    SubtypeVal = 'SubtypeValue',
    Modu = 'Modulo',
    Cmacro = 'CodeMacro',
    DvsBy = 'DivisibleBy',
    Equ = 'Equality',
    Ineq = 'Inequality',
    RelCreate = 'RelativeCreation',
    SubRel = 'SubRelative',
    Space = 'Space',
    For = 'For',
    While = 'While',
    Iter = 'Iterate',
    Delimiter = 'Delimiter',
    Ref = 'Reference',
    Regress = 'Regress',
    Jump = 'Jump',
    Power = 'Power',
    Call = 'Call',
    Query = 'Query',


    Assign = 'Assignment',
    CustRel = 'CustomRelative',
    Logic = 'LogicalOperator',
    ArithOper = 'ArithmeticOperator',
    Expr = 'Expression',
    EPG = 'Expunge',
    Lone = 'Lone',
    Alg = 'Algorithm',
    Func = 'Function',
    Vect = 'Vector',
    Coll = 'Collection',
    JSON = 'JSON',
    Seq = 'Sequence',
    Uni = 'Union',
    Int = 'Integer',
    Dec = 'Decimal',
    Ternary = 'Ternary',

    TypeArr = 'TypeArray',
    Indexing = 'Indexing',

    ErrorKey = 'ErrorKey',

    RAccess = 'RAccess',
    VAccess = 'VAccess',
    PAccess = 'PAccess',
    DAccess = 'DAccess',
    Add = 'Add',
    Subtract = 'Subtract',
    Multiply = 'Multiply',
    Divide = 'Divide',
    Exponentiate = 'Exponentiate',
    Modulate = 'Modulate',
    DiviseBy = 'DiviseBy',
    Compare = 'Comparison',
    Combine = 'LogicalCombination'
}

export const ktypes: string[] = [
    'dync',
    'obj',
    'uom',
    'ovld',
    'md',
    'init',
    'reach',
    'cannil',
    'fspace',
    'argspace',
    'arrspace',
    'instance',
    'uniq',
    'order',
    'immute',
    'ktype',
    'seq',
    'base',
    'usn',
    'sn',
    'raw',
    'lambda',
    'lrhs',
    'r2',
    'recur',
    'lhs',
    'exclude', // for assoc keys
    'ctx' // for rels
];

export const mods: string[] = [
    'precisionset',
    'instanceswap',
    'targets',
    'applytodefault',
    'stacktrace',
    'mul',
    'each',
    'negative',
    'includekeys',
    'includeaccs',
    'filterparamexc',
    'noaccessdupe',
    'autocast',
    'excludeaccs',
    'uovd',
    'once',
    'ktypedisabledefault',
    'all',
    'inverse',
    'formatinverse',
    'simulation'
];

export const TOKENS: string[][] = [
    ['¬', 'ErrorKey'],
    [' ', 'Space'],
    ['\n', 'LineBrk'],
    ['\\\\', 'Delimiter'],
    ['+', 'Plus'],
    ['*', 'Asterisk'],
    [',', 'Comma'],
    ['/', 'ForwardSlash'],
    ['\\', 'Backslash'],
    ['val', 'ValDT'],
    ['ambg', 'AmbDT'],
    ['uni', 'UniDT'],
    ['sc', 'StringDT'],
    ['num', 'NumDT'],
    ['int', 'IntDT'],
    ['dec', 'DecDT'],
    ['char', 'CharDT'],
    ['bool', 'BoolDT'],
    ['cmacro', 'CmacDT'],
    ['localize', 'LocalDT'],
    ['res', 'ResDT'],
    ['io', 'IODT'],
    ['assoc', 'AssocDT'],
    ['rgx', 'RgxDT'],
    ['rel','RelDT'], 
    ['gtype','GhostDT'], 
    ['complex','CmplxDT'], 
    ['dtype','DtypeDT'], 
    ['ftype','FtypeDT'], 
    ['rtype','RtypeDT'], 
    ['special','SpecDT'], 
    ['uom','UomDT'], 
    ['anon','AnonDT'],
    ['!=', 'Ineq'],
    ['==', 'Equ'],
    ['=', 'AssignOper'],
    ['!', 'Exclamation'],
    ['%%', 'DvsBy'],
    ['%', 'Modu'],
    ['>>', 'PrOvd'],
    ['in', 'Input'],
    [':', 'ObjAcc'],
    ['$', 'Self'],
    ['.', 'KtypeChain'],
    [';;', 'FullContext'],
    [';', 'Context'],
    ['<-', 'DeContext'],
    ['_', 'ProcAccess'],
    ['-', 'Hyphen'],
    ['&', 'And'],
    ['|', 'Or'],
    ['>=', 'GTE'],
    ['<=', 'LTE'],
    ['>', 'RightAngleBracket'],
    ['<', 'LeftAngleBracket'],
    ['vect', 'VectDT'],
    ['arr', 'ArrDT'],
    ['coll', 'CollDT'],
    ['json', 'JSONDT'],
    ['fnc', 'FncDT'],
    ['alg', 'AlgDT'],
    ['proc', 'ProcDT'],
    ['~', 'Unary'],
    ['@', 'AtSymbol'],
    ['??', 'InfArg'],
    ['?', 'QuestionMark'],
    ['^', 'Power'],
    ['#', 'ValAcc'],
    ['if', 'If'],
    ['iter', 'Iter'],
    ['for', 'For'],
    ['while', 'While'],
    ['eif', 'ElseIf'],
    ['else', 'Else'],
    ['regress', 'Regress'],
    ['jump', 'Jump'],
    ['switch', 'Switch'],
    ['case', 'Case'],
    ['def', 'Def'],
    ['glob', 'Glob'],
    ['Event', 'Event'],
    ['Mute', 'Mute'],
    ['rn', 'Return'],
    ['Dtype', 'Dtype'],
    ['Ktype', 'Ktype'],
    ['Args', 'Args'],
    ['Nilq', 'IsNil'],
    ['Set', 'Set'],
    ['Enable', 'Enable'],
    ['Send', 'Send'],
    ['Infer', 'Infer'],
    ['Strict', 'Strict'],
    ['That', 'That'],
    ['Apply', 'Apply'],
    ['Alias', 'Alias'],
    ['Expunge', 'Expunge'], 
    ['Augment', 'Augment'],
    ['Serialize', 'Serialize'],
    ['Coerce', 'Coerce'],
    ['C0', 'Code0'],
    ['cont', 'Continue'],
    ['sysc', 'SystemC'],
];

export type NthD<T> = (T | NthD<T>)[];

export interface TokenNode<T extends TokenType> {
    type: T,
    ln?: number,
    col?: number 
} export interface TokenValueNode<T extends TokenType> extends TokenNode<T> {
    val: string
} export interface TokenMultiValueNode<T extends TokenType> extends TokenNode<T> {
    vals: Token[]
} 

export function valToType(ptype: string, val: string): string {
    switch(ptype) {
        case "Number": return val.includes(".") ? 'Decimal' : 'Integer';
        case "String":
        case "Boolean":
        case "Character":
        default: return val;
    }
} 
export const attbtco: Record<string, string> = { 
    'Number': 'num', 'Integer': 'int', 'Decimal': 'dec', 'String': 'sc', 'Character': 'char',
    'Array': 'arr', 'Vector': 'vect', 'Collection': 'coll', 'Union': 'uni', 'Input': 'in',
    'Association': 'assoc', 'Procedure': 'proc', 'Algorithm': 'alg', 'Function': 'fnc', 
    'Boolean': 'bool', 'Special': 'special', 'Resource': 'res', 'Ambiguous': 'ambg', 'Value': 'val',
    'Anonymous': 'anon', 'CodeMacro': 'cmacro', 'Regex': 'rgx', 'UnitOfMeasurement': 'uom', 
    'Relative': 'rel', 'Ghost': 'gtype', 'Complex': 'complex', 'Dtype': 'dtype', 'Ftype': 'ftype', 'Rtype': 'rtype'
}; export const bttatco: Record<string, string> = { 
    'num': 'Number', 'int': 'Integer', 'dec': 'Decimal', 'sc': 'String', 'char': 'Character',
    'arr': 'Array', 'vect': 'Vector', 'coll': 'Collection', 'uni': 'Union', 'in': 'Input',
    'assoc': 'Association', 'proc': 'Procedure', 'alg': 'Algorithm', 'fnc': 'Function', 
    'bool': 'Boolean', 'special': 'Special', 'rgx': 'RegularExpression', 'res': 'Resource', 
    'cmacro': 'CodeMacro', 'uom': 'UnitOfMeasurement', 'ambg': 'Ambiguous', 'val': 'Value',
    'anon': 'Anonymous', 'rel': 'Relative', 'gtype': 'Ghost', 'complex': 'Complex', 
    'dtype': 'Dtype', 'ftype': 'Ftype', 'rtype': 'Rtype'
}; 
export function attbtc(astType: string) { // AST-Type to Bytl-Type conversion
    return attbtco[astType];
} export function bttatc(bytlType: string) { // Bytl-Type to AST-Type conversion
    return bttatco[bytlType];
}

export type Type = { trueType: string, nrquo?: boolean, rest: { bytlType: string, parentType: string }, regex?: RegExp };
export const Types: Type[] = [
    { trueType: 'Integer', nrquo: true, rest: { bytlType: 'Int', parentType: 'Number' } },
    { trueType: 'Number', rest: { bytlType: 'Num', parentType: 'Number' }, regex: /^\d+\.\d+$|^\d+$/ },
    { trueType: 'Character', rest: { bytlType: 'Char', parentType: 'String' }, regex: /^'.'$/ },
    { trueType: 'Boolean', nrquo: true, rest: { bytlType: 'Bool', parentType: 'Boolean' }, regex: /^true$|^false$/ },
    { trueType: 'String', rest: { bytlType: 'Sc', parentType: 'String' }, regex: /^".*"$/ },
    { trueType: 'Decimal', rest: { bytlType: 'Dec', parentType: 'Number' } },
    { trueType: 'Procedure', rest: { bytlType: 'Proc', parentType: 'Procedure' } },
    { trueType: 'Array', rest: { bytlType: 'Arr', parentType: 'Array' } },
    { trueType: 'Vector', rest: { bytlType: 'Vect', parentType: 'Array' } },
    { trueType: 'Nil', nrquo: true, rest: { bytlType: 'Nil', parentType: 'Nil' }, regex: /^nil$/ },
    { trueType: 'CodeMacro', nrquo: true, rest: { bytlType: 'Cmacro', parentType: 'CodeMacro' }, regex: /^c\{.*\}$/ }
];

// the type hierarchy: every type with the types it sits under (a merged type sits under multiple)
export const HIERARCHY: { [type: string]: string[] } = {
    Integer: ['Number'], Decimal: ['Number'], UnitOfMeasurement: ['Number', 'Special'],
    Character: ['String'], Union: ['Ambiguous'],
    Vector: ['Array'], Collection: ['Array'], JSON: ['Array'], Association: ['Array', 'Relative'],
    Regex: ['Special'], CodeMacro: ['Special'],
    Function: ['Procedure'], Algorithm: ['Procedure'], Anonymous: ['Procedure'],
    Ghost: ['Complex'], Dtype: ['Ghost'], Ftype: ['Ghost'], Rtype: ['Ghost']
}; export const ABSTRACT = new Set(['Complex', 'Ghost', 'Dtype', 'Ftype', 'Rtype']);

export type arg = {
    type: Complex,
    mods: Set<string>,
    name: string,
    defVal?: AST<TokenType>[]
};

export interface Complex {
    type: string,
    ktypes?: {
        t: string,
        p?: Token[],
        args?: arg[]
    }[],
    etypes?: Complex[],
    args?: arg[],
    rel?: string,
    vfilter?: { [TokenType.Expr]: Expression }[]
}

export type AllTokens<T extends TokenType> = TokenNode<T> | TokenValueNode<T> | TokenMultiValueNode<T>;
export type ParseKey<T extends TokenType> = NthD<AllTokens<T>> | AllTokens<T>;
export type LC = { l: number, c: number };
export type ASTExpr = AST<TokenType>[];

export type Assign = {
    name: { n: string } & LC,
    ctype: { m: Complex } & LC,
    val: AST<TokenType>[],
    glob?: boolean
}; export type Orp = {
    name?: string,
    vals: unknown[]
}; export type Association = {
    labels: string[],
    entries: AST<TokenType>[][][]
}; export type AssocSignature = [string, string][]; // [type, name][]
export type Print = {
    args: AST<TokenType>[][]
}; export type IfStatement = {
    condition: AST<TokenType>[]
    block: AST<TokenType>[]
}; export type ElseIfStatement = IfStatement;
export type ElseStatement = {
    block: AST<TokenType>[]
}; export type LogicalOperator = {
    type: string
}; export type ArithmeticOperator = {
    type: string,
}; export type relbase<T extends Omit<Assign, "val"> | never> = {
    name: string,
    value?: string | AST<TokenType>[],
    dtype?: Pick<Assign, "ctype">,
    args?: arg[]
}; export type CustomRelative = {
    name: string,
    param?: {
        rtype: string,
        name: string,
        ctype?: Complex
    },
    parent: string,
    ext?: '+' | '=',
    opaque?: true,
    layer?: string,
    etypes?: { name: string, mod?: '?' | '??' }[],
    consts?: relbase<never>[],
    procs?: relbase<Omit<Assign, "val">>[],
    subrels?: Omit<CustomRelative, "param">[]
}; export type Ternary = {
    if: Expression,
    action: Expression,
    elseifs?: Expression[],
    else: Expression
}; export type Lone = { value: string };
export type For = {
    name?: string,

    init?: AST<TokenType>[],
    condition?: AST<TokenType>[],

    from?: AST<TokenType>[],
    to?: AST<TokenType>[],
    step?: AST<TokenType>[],

    action: AST<TokenType>[],
}; export type While = {
    condition: AST<TokenType>[],
    action: AST<TokenType>[],
}; export type Iter = {
    iterable: AST<TokenType>[],
    names: string[],
    action: AST<TokenType>[]
}

export type Procedure = {
    args?: {
        type: Complex,
        mods: string[],
        name: string
    }[],
    act: AST<TokenType>[]
}; 
export type Arr = { values: AST<TokenType>[][] };
export type Variable = {
    name: string,
    type: string
}; 
export type Indexing = {
    arr: AST<TokenType>[],
    vals: AST<TokenType>[]
};
export type Call = {
    name: string,
    left: AST<TokenType>[][],
    right: AST<TokenType>[][]
};
export type Access = {
    type: 'R' | 'V' | 'P' | 'D',
    main: AST<TokenType>,
    sub: AST<TokenType> 
}; export type Exponentiate = {
    base: AST<TokenType>,
    expo: AST<TokenType>
}; export type Add = {
    left: AST<TokenType>,
    right: AST<TokenType>
}; export type Subtract = {
    subtractor: AST<TokenType>,
    subtractee: AST<TokenType>
}; export type Multiply = {
    left: AST<TokenType>,
    right: AST<TokenType>
}; export type Divide = {
    divisor: AST<TokenType>,
    dividee: AST<TokenType>
}; export type Modulate = {
    divisor: AST<TokenType>,
    factor: AST<TokenType>
}; export type DiviseBy = {
    divisor: AST<TokenType>,
    factor: AST<TokenType>
}; export type ProceduralReturn = {
    return: AST<TokenType>[]
}; export type Nothing = 'Lack' | 'Nil';

export const OperFEA = ['Plus', 'Hyphen', 'Asterisk', 'ForwardSlash', 'And', 'Or', 'Modu', 'LeftAngleBracket', 
                        'RightAngleBracket', 'ObjAcc', 'ValAcc', 'Equ', 'Ineq', 'Array', 'Power',
                        'GreaterThanOrEqualTo', 'LessThanOrEqualTo', 'DivisibleBy'] as const;
type OperFE = TokenNode<TokenType.Plus> | TokenNode<TokenType.Hyphen> | TokenNode<TokenType.Asterisk> | 
TokenNode<TokenType.ForwardSlash> | TokenNode<TokenType.And> | TokenNode<TokenType.Or> | TokenNode<TokenType.Modu> |
TokenNode<TokenType.LeftAngleBracket> | TokenNode<TokenType.RightAngleBracket> | TokenNode<TokenType.ObjAcc> | 
TokenNode<TokenType.ProcAccess> | TokenNode<TokenType.ValAcc> | TokenNode<TokenType.Equ> | TokenNode<TokenType.Ineq> | 
TokenNode<TokenType.Comma> | TokenNode<TokenType.KtypeChain> | TokenNode<TokenType.Context> | TokenMultiValueNode<TokenType.Array> |
TokenNode<TokenType.Power>;
type ValueFE =  TokenMultiValueNode<TokenType> | TokenValueNode<TokenType> | 
                TokenValueNode<TokenType.Self> | TokenNode<TokenType.Literal> |
                TokenNode<TokenType.Nothing> | TokenValueNode<TokenType.Nil> | TokenValueNode<TokenType.Lack>;

export type Expression = (ValueFE | OperFE | AST<TokenType.Call>)[];
export const VListFE: string[] = ['array', 'block', 'associationblock', 'association', 'number', 'string', 'boolean', 'nothing', 'nil', 'lack', 
    'regularexpression', 'character', 'resource', 'procedure', 'literal', 'block', 'curlyblock', 'kinetictypechain', 'escapedblock', 'special', 'selfparameter'];
export const OListFE: string[] = ['plus', 'hyphen', 'asterisk', 'forwardslash', 'and', 'or', 'modulo', 'leftanglebracket', 'atsymbol',
'rightanglebracket', 'objectaccess', 'procedureaccess', 'valueaccess', 'equality', 'inequality', 'divisibleby', 'greaterthanorequalto', 
'lessthanorequalto', 'kinetictypevalue', 'context', 'exclamation', 'indexing', 'power', 'questionmark'];
export const FListFE: string[] = VListFE.concat(OListFE);

export type PET = 'Number' | 'String' | 'Array' | 'Association' | 'Boolean' | 'Literal' | 'Relative' | 'Procedure';

export type OpSpec = { node: string, l: string, r: string, key: string, verb: string, kind: 'access' | 'arith' | 'compare' | 'combine' | 'query', acc?: string };
export const OPS: Record<string, OpSpec> = {
    ObjectAccess:    { node: TokenType.RAccess, l: 'main', r: 'sub', key: 'ObjAcc', verb: 'access', kind: 'access', acc: 'R' },
    ValueAccess:     { node: TokenType.VAccess, l: 'main', r: 'sub', key: 'ValAcc', verb: 'access', kind: 'access', acc: 'V' },
    ProcedureAccess: { node: TokenType.PAccess, l: 'main', r: 'sub', key: 'ProcAcc', verb: 'access', kind: 'access', acc: 'P' },
    DeContext:       { node: TokenType.DAccess, l: 'main', r: 'sub', key: 'DeContext', verb: 'access', kind: 'access', acc: 'D' },
    AtSymbol:        { node: TokenType.Query, l: 'main', r: 'keys', key: 'AtSymbol', verb: 'query', kind: 'query' },
    Power:           { node: TokenType.Exponentiate, l: 'base', r: 'expo', key: 'Power', verb: 'exponentiate', kind: 'arith' },
    Modulo:          { node: TokenType.Modulate, l: 'divisor', r: 'factor', key: 'Modu', verb: 'modulate', kind: 'arith' },
    DivisibleBy:     { node: TokenType.DiviseBy, l: 'divisor', r: 'factor', key: 'DivisibleBy', verb: 'check the divisibility of', kind: 'arith' },
    Asterisk:        { node: TokenType.Multiply, l: 'left', r: 'right', key: 'Asterisk', verb: 'multiply', kind: 'arith' },
    ForwardSlash:    { node: TokenType.Divide, l: 'divisor', r: 'dividee', key: 'ForwardSlash', verb: 'divide', kind: 'arith' },
    Plus:            { node: TokenType.Add, l: 'left', r: 'right', key: 'Plus', verb: 'add', kind: 'arith' },
    Hyphen:          { node: TokenType.Subtract, l: 'subtractor', r: 'subtractee', key: 'Hyphen', verb: 'subtract', kind: 'arith' },
    GreaterThanOrEqualTo: { node: TokenType.Compare, l: 'left', r: 'right', key: 'GreaterThanOrEqualTo', verb: 'compare', kind: 'compare' },
    LessThanOrEqualTo:    { node: TokenType.Compare, l: 'left', r: 'right', key: 'LessThanOrEqualTo', verb: 'compare', kind: 'compare' },
    RightAngleBracket:    { node: TokenType.Compare, l: 'left', r: 'right', key: 'RightAngleBracket', verb: 'compare', kind: 'compare' },
    LeftAngleBracket:     { node: TokenType.Compare, l: 'left', r: 'right', key: 'LeftAngleBracket', verb: 'compare', kind: 'compare' },
    Equality:        { node: TokenType.Compare, l: 'left', r: 'right', key: 'Equ', verb: 'compare', kind: 'compare' },
    Inequality:      { node: TokenType.Compare, l: 'left', r: 'right', key: 'Ineq', verb: 'compare', kind: 'compare' },
    And:             { node: TokenType.Combine, l: 'left', r: 'right', key: 'And', verb: 'combine', kind: 'combine' },
    Or:              { node: TokenType.Combine, l: 'left', r: 'right', key: 'Or', verb: 'combine', kind: 'combine' }
};
// highest precedence first; operators within one level fold left to right
export const LEVELS: string[][] = [
    ['ObjectAccess', 'ValueAccess', 'ProcedureAccess', 'DeContext', 'AtSymbol'],
    ['Power'],
    ['Modulo', 'DivisibleBy'],
    ['Asterisk', 'ForwardSlash'],
    ['Plus', 'Hyphen'],
    ['GreaterThanOrEqualTo', 'LessThanOrEqualTo', 'RightAngleBracket', 'LeftAngleBracket', 'Equality', 'Inequality'],
    ['And'],
    ['Or']
];

export type AST<T extends TokenType> = {
    [k in T as string]?: 
        (   Assign | Orp | Print | IfStatement | LogicalOperator | ElseStatement | CustomRelative | 
            Expression | Variable | Lone | Procedure | Arr | Indexing | ArithmeticOperator | Add |
            Call | Access | Exponentiate | Subtract | Multiply | Divide | Modulate | DiviseBy |
            ProceduralReturn | For | While | Iter | Association )
        & LC & { rt?: PET }
};

export function Null<T>(u: unknown): T {
    if(u === null || u === undefined) throw new Error('Variable is null');
    else return u as T;
}

export function literalCheck<T extends TokenType>(node: AST<T>): string | void {
    function literalError(): void { throw Error('Invalid literal'); }
    if(Object.keys(node).length === 1) {
        const ovn0 = Object.values(node)[0];
        if(typeof ovn0 === 'string') {
            if(['String', 'Number'].includes(ovn0)) return ovn0;
            else literalError();
        } else literalError();
    } else literalError();
} export function literalConversion(literalValue: string): string {
    for(const r of Types.filter(e => e?.regex)) {
        if(r.regex?.test(literalValue)) {
            return r.rest.parentType;
        }
    } return '';
}

export function pType(type: string) {
    const tm: { [k: string]: string } = {
        'Integer': 'Number',
        'Decimal': 'Number',

        'Character': 'String',

        'Algorithm': 'Procedure',
        'Function': 'Procedure',
        'Anonymous': 'Procedure',

        'Vector': 'Array',
        'Collection': 'Array',

        'Union': '*'
    };

    return tm[type] ?? type;
}

export type ParseType = Assign | Orp | Print;
export const MultiTypes: string[] = [
    'Vector',
    'Array',
    'Collection',
    'Sequence',
    'Association',
    'JSON'
].map(e => e + 'DataType');
export const Primitives: string[] = [
    'Number',
    'Boolean',
    'String',
    'Character',
    'Association',
    'Procedure',
    'Function',
    'Algorithm',
    'Anonymous'
];

export const DataTypes: string[] = [
    'sc',
    'int',
    'dec',
    'val',
    'ambg',
    'json',
    'char',
    'seq',
    'vect',
    'arr',
    'coll',
    'num',
    'fnc',
    'alg',
    'proc',
    'comm',
    'assoc',
    'rgx',
    'bool',
    'res'
];

export type Token = 
    TokenNode<TokenType.AssignOper> | 
    TokenNode<TokenType.ValDT> |
    TokenNode<TokenType.For> |
    TokenNode<TokenType.While> |
    TokenNode<TokenType.Iter> |
    TokenNode<TokenType.Delimiter> |
    TokenNode<TokenType.Plus> | 
    TokenNode<TokenType.Asterisk> |
    TokenNode<TokenType.ForwardSlash> |
    TokenNode<TokenType.Backslash> |
    TokenNode<TokenType.LineBrk> |
    TokenNode<TokenType.PrOvd> |
    TokenNode<TokenType.LineEnder> |
    TokenNode<TokenType.AmbDT> |
    TokenNode<TokenType.ArrDT> |
    TokenNode<TokenType.StringDT> |
    TokenNode<TokenType.Tab> |
    TokenNode<TokenType.NumDT> |
    TokenNode<TokenType.CharDT> |
    TokenNode<TokenType.BoolDT> |
    TokenNode<TokenType.FncDT> |
    TokenNode<TokenType.LocalDT> |
    TokenNode<TokenType.AlgDT> |
    TokenNode<TokenType.ResDT> |
    TokenNode<TokenType.IODT> |
    TokenNode<TokenType.ProcDT> |
    TokenNode<TokenType.AssocDT> |
    TokenNode<TokenType.RgxDT> |
    TokenNode<TokenType.Input> |
    TokenNode<TokenType.KtypeChain> |
    TokenNode<TokenType.Context> |
    TokenNode<TokenType.FullContext> |
    TokenNode<TokenType.ProcAccess> |
    TokenNode<TokenType.Lambda> |
    TokenNode<TokenType.Regress> |
    TokenNode<TokenType.Jump> |
    TokenNode<TokenType.And> |
    TokenNode<TokenType.Or> |
    TokenNode<TokenType.Exclamation> |
    TokenNode<TokenType.LeftAngleBracket> |
    TokenNode<TokenType.RightAngleBracket> |
    TokenNode<TokenType.RightSquareBracket> |
    TokenNode<TokenType.BaseKtypeRef> |
    TokenNode<TokenType.MultiArgs> |
    TokenNode<TokenType.AtSymbol> |
    TokenNode<TokenType.OptParam> |
    TokenNode<TokenType.ArithOper> |
    TokenNode<TokenType.ValAcc> |
    TokenNode<TokenType.ObjAcc> |
    TokenNode<TokenType.DeContext> |
    TokenNode<TokenType.CollDTCreate> |
    TokenNode<TokenType.Hyphen> |
    TokenNode<TokenType.If> |
    TokenNode<TokenType.ElseIf> |
    TokenNode<TokenType.Else> |
    TokenNode<TokenType.Switch> |
    TokenNode<TokenType.Case> |
    TokenNode<TokenType.Def> |
    TokenNode<TokenType.Self> |
    TokenNode<TokenType.Glob> |
    TokenNode<TokenType.Event> |
    TokenNode<TokenType.Mute> |
    TokenNode<TokenType.Return> |
    TokenNode<TokenType.Dtype> |
    TokenNode<TokenType.Ktype> |
    TokenNode<TokenType.Args> |
    TokenNode<TokenType.IsNil> |
    TokenNode<TokenType.Set> |
    TokenNode<TokenType.Enable> |
    TokenNode<TokenType.Send> |
    TokenNode<TokenType.Infer> |
    TokenNode<TokenType.Strict> |
    TokenNode<TokenType.Comma> |
    TokenNode<TokenType.That> |
    TokenNode<TokenType.Apply> |
    TokenNode<TokenType.Alias> |
    TokenNode<TokenType.Expunge> |
    TokenNode<TokenType.Coerce> |
    TokenNode<TokenType.Augment> |
    TokenNode<TokenType.Serialize> |
    TokenNode<TokenType.ScCast> |
    TokenNode<TokenType.ArrCast> |
    TokenNode<TokenType.CharCast> |
    TokenNode<TokenType.IntCast> |
    TokenNode<TokenType.BoolCast> |
    TokenNode<TokenType.Code0> |
    TokenNode<TokenType.Continue> |
    TokenNode<TokenType.SystemC> |
    TokenNode<TokenType.QuestionMark> |
    TokenNode<TokenType.InfArg> |
    TokenNode<TokenType.Ineq> |
    TokenNode<TokenType.Equ> |
    TokenNode<TokenType.Space> |
    TokenNode<TokenType.UniDT> |
    TokenNode<TokenType.Power> | 

    TokenMultiValueNode<TokenType.Array> |
    TokenMultiValueNode<TokenType.Block> |
    TokenMultiValueNode<TokenType.EBlock> |
    TokenMultiValueNode<TokenType.CurlyBlock> |
    TokenMultiValueNode<TokenType.AssocBlock> |
    TokenMultiValueNode<TokenType.Association> |
    TokenMultiValueNode<TokenType.TypeArr> |
    TokenMultiValueNode<TokenType.Indexing> |
    TokenMultiValueNode<TokenType.RelCreate> |
    TokenMultiValueNode<TokenType.SubRel> |
    TokenMultiValueNode<TokenType.Cmacro> | 
    TokenMultiValueNode<TokenType.Ternary> |

    TokenValueNode<TokenType.String> |
    TokenValueNode<TokenType.RegExp> |
    TokenValueNode<TokenType.Number> |
    TokenValueNode<TokenType.Char> |
    TokenValueNode<TokenType.Special> |
    TokenValueNode<TokenType.Bool> |
    TokenValueNode<TokenType.Resource> |
    TokenValueNode<TokenType.IOStream> |
    TokenValueNode<TokenType.Procedure> |
    TokenValueNode<TokenType.MultiLineComment> |
    TokenValueNode<TokenType.KtypeVal> |
    TokenValueNode<TokenType.SubtypeVal> |
    TokenValueNode<TokenType.MacVar> |
    TokenValueNode<TokenType.Ref> |
    TokenValueNode<TokenType.Literal> |
    TokenValueNode<TokenType.Nothing> |
    TokenValueNode<TokenType.Nil> | 
    TokenValueNode<TokenType.Lack>;
    
    
export type PToken = 
    ParseKey<TokenType.Association> |
    ParseKey<TokenType.Assign> |
    ParseKey<TokenType.Vect> |
    ParseKey<TokenType.Coll> |
    ParseKey<TokenType.Uni> |
    ParseKey<TokenType.JSON> |
    ParseKey<TokenType.Seq> |
    ParseKey<TokenType.Int> |
    ParseKey<TokenType.Dec> |
    ParseKey<TokenType.Alg> |
    ParseKey<TokenType.Func>

export const TOKENMAP: Array<{ key: string, val: TokenNode<TokenType> }> = TOKENS.map((e, i) => (
    { key: e[0], val: { type: TokenType[TOKENS[i][1] as keyof typeof TokenType] } }
));

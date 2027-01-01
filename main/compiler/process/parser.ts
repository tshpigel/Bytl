import { lexed, CODE, Lexer } from "./lexer.ts";
import type { Assign, Token, AST, TokenValueNode, TokenMultiValueNode, CustomRelative, relbase, Expression, arg, Ternary, Association } from "../misc/general/tokens.ts";
import { TokenType, Complex, FListFE, VListFE, OListFE, OpSpec, OPS, LEVELS, attbtc, attbtco, bttatc } from "../misc/general/tokens.ts";
import { lookAheadStr, lookAheadReg, lookBehindReg } from "../misc/general/looks.ts";
import { exception, Exceptions } from "../misc/exceptions.ts";
import { NthD, pType as basePType, HIERARCHY, ABSTRACT } from "../misc/general/tokens.ts";
import { TEXPRS } from "../misc/general/texpr.ts";

// the names of the encapsulated types ([E ?F]) of the relative being made: what they stand for is only known per variable (r[int] v)
const tparams = new Set<string>();
function pType(type: string): string { return tparams.has(type) ? '*' : basePType(type); }

// deno-lint-ignore no-explicit-any
type Any = any;

type rctype = { acc: 'c' | 'p' | 'r', name: string, in: boolean, out?: boolean };
const context: rctype[] = [];

function insctx(...ctx: rctype[]) {
    context.push(...ctx);
}

function excParse(t: keyof typeof Exceptions, args: string[], l: number, c: number, rgx = /[^\W_]/): never {
    exception(t, args, l, c, CODE, 'Pars', rgx);
}

export type vtype = { 
    name: string, 
    pType: string, 
    lhs?: number, rhs?: [number, number],
    args?: arg[], lhsArgs?: arg[],
    ovld?: boolean,
    rt?: string, // return type (as a primitive type)
    rtc?: Complex, // return type (as a complex type)
    self?: string, // a method of a relative: the reference value it is called on when it is named bare inside the relative
    keys?: number, // only for association: how many `@` key slots it has
    rel?: string,  // a relative the variable was declared with (r var = 5)
    nil?: boolean, // true with a .cannil ktype
    ebind?: Record<string, string>, // a variable of a relative with encapsulated types (r[int sc] v): what E, F... stand for
    rtn?: string, // a procedure returning an encapsulated type: its name (E)
    fn?: boolean, // a fnc (no return)
    anon?: boolean, // an anon (uses {...})
    ec?: Complex, // array with encapsulated types (for type checking)
    lit?: { info: RelInfo, ctx?: string } // a rel variable: the members it was given, and the relative it was written inside of (.ctx(;name))
} | null;

const variables: NthD<vtype> = [];

// every type has a casting procedure _TYPE (the type's name in capitals), which takes the one closest value (~)
// eg '_INT x[0] + 1' is '(_INT x[0]) + 1' while no unary is '_INT (x[0] + 1)'
for (const t of Object.keys(attbtco)) {
    (variables as vtype[]).push({
        name: attbtc(t)!.toUpperCase(), pType: 'Procedure', lhs: 0, rhs: [1, 1], rt: pType(t),
        args: [{
            type: { type: 'Ambiguous', ktypes: [], etypes: [], args: undefined },
            mods: new Set<string>([TokenType.Unary]), name: 'x'
        } as unknown as arg],
        lhsArgs: []
    });
}

let scope = 0;

function exists(v: string): boolean { return !!avail().find(e => e?.name === v); }

// a global procedure declared further down the file: inside a procedure body it can already be used (the body only runs once the whole file is read)
let hoistFind: ((name: string) => NonNullable<vtype>[]) | undefined;
const hoisting = (): boolean => retRT.length > 0 || procPath.length > 0;

function vcheck(vs: string, l: number, c: number, slice?: boolean, outer?: boolean): vtype | never {
    const vn: string = vs.slice(0, slice ? -6 : Infinity);
    const all = avail().filter(e => e?.name === vn); // outermost first
    return (outer ? all[0] : all.at(-1)) ?? (hoisting() ? hoistFind?.(vn).at(-1) : undefined) ?? excParse("InexistentVariable", [vn], l, c - 1);
}

function avail(): vtype[] {
    let c: vtype[] = variables as vtype[];
    for(let i = 0; i < scope; i++) {
        c = c.filter((e: vtype | vtype[]) => {
            if(e === null) return false;
            if(Array.isArray(e)) return e[e.length - 1] !== null;
            
            return true;
        }).flat(1);
    }
    return c;
}

export function flatV(v = variables, s = scope): vtype[] {
    return ((v as unknown[]).flat(s - 1) as 
        typeof v extends NthD<infer T> ? T[] : never
    );
}

function add(e: vtype | []): void {
    ((scope > 0 ? flatV().filter(Array.isArray).at(-1) || variables : variables) as NthD<vtype>).push(e);
}

function invalidate(): void {
    add(null);
    scope--;
    for(const [n, d] of relScope) if(d > scope) { 
        relScope.delete(n); 
        relatives.delete(n); 
        userTypes.delete(n); 
        relParents.delete(n); 
    }
}

function rhsRange(args: arg[]): [number, number] {
    let min = 0;
    let max = 0;
    for(const a of args) {
        const m = a.mods;
        if(m.has("QuestionMark") || a.defVal) max++;
        else if (m.has("InfiniteArguments")) max = Infinity;
        else { min++ ; max++ }
    }
    return [min, max];
}

function bindEtypes(rel: string, given: Complex[]): Record<string, string> {
    const out: Record<string, string> = {};
    given = given.slice(userTypes.get(rel)?.etypes?.length ?? 0); // the first ones belong to the reference type, not to the user
    (relEtypes.get(rel) ?? []).forEach((d, k) => { out[d.name] = d.mod === '??' ? '*' : given[k] ? pType(given[k].type) : '*'; });
    return out;
}

// array type checking rules
function checkElems(want: Complex | undefined, node: Any): void {
    if(!want || !['Array', 'Vector', 'Collection'].includes(want.type) || !node) return;
    const ets = (want.etypes ?? []).map(e => pType(e.type));
    if(ets.includes('*')) return;
    let elems: string[];
    if(node.Array) elems = (node.Array.values as Any[][]).map(v => v[0] ? typeOf(v[0]) : '*');
    else if(node.Literal) {
        const ec = avail().find(x => x?.name === node.Literal.name)?.ec;
        if(!ec) return;
        elems = (ec.etypes ?? []).map(e => pType(e.type));
        if(ec.type !== 'Vector') elems.push('*'); // it may hold others
    } else return;
    if(elems.length === 0) return;
    // without types a vector holds whatever type its first (known) element has; arr and coll hold anything
    if(!ets.length) {
        if(want.type !== 'Vector') return;
        const first = elems.find(e => e !== '*' && e !== 'Nil' && e !== 'Lack');
        if(first) ets.push(first);
        else return;
    }
    const fits = (e: string, t: string) => e === '*' || e === 'Nil' || e === 'Lack' || assignable(t, e, false);
    const [l, c] = posOf(node);
    const where = [l, c - 1] as [number, number];
    if(want.type === 'Vector' && !elems.every(e => ets.some(t => fits(e, t)))) excParse("InvalidVector", [], ...where);
    if(want.type === 'Collection' && !ets.every(t => elems.some(e => fits(e, t)))) excParse("InvalidCollection", [], ...where);
    if(want.type === 'Array' && !elems.some(e => ets.some(t => fits(e, t)))) excParse("InvalidArray", [], ...where);
}

function typeInfo(c?: Complex): Partial<NonNullable<vtype>> {
    return {
        ...(c?.type === 'Association' && c.etypes?.length ? { keys: c.etypes.filter(e => e.type.startsWith('@')).length } : {}),
        ...(c?.ktypes?.some(k => k.t === 'cannil') ? { nil: true } : {}),
        ...(c?.rel ? { rel: c.rel } : {}),
        ...(c && ['Array', 'Vector', 'Collection'].includes(c.type) && c.etypes?.length ? { ec: c } : {}),
        ...(c?.rel && c.etypes?.length ? { ebind: bindEtypes(c.rel, c.etypes) } : {})
    };
}

// may nil (or lack, for optional arguments) be passed for this argument
const canNil = (a?: arg): boolean => !!a && (a.mods.has('QuestionMark') || !!a.type?.ktypes?.some(k => k.t === 'cannil'));

// procedure signature
function procsig(c: Complex): NonNullable<vtype> extends infer V ? Partial<V> : never {
    const lhsArgs = c.ktypes?.find(e => e.t === 'lhs')?.args ?? [];
    const args = c.args ?? [];
    return {
        lhs: lhsArgs.length, lhsArgs, args, rhs: rhsRange(args),
        ...(c.type === 'Function' ? { fn: true } : 
            { rt: c.etypes?.[0] ? pType(c.etypes[0].type) : '*', ...(c.etypes?.[0] ? { rtc: c.etypes[0] } : {}) }),
        ...(c.type !== 'Function' && c.etypes?.[0] && tparams.has(c.etypes[0].type) ? { rtn: c.etypes[0].type } : {}),
        ovld: !!c.ktypes?.some(k => k.t === 'ovld')
    };
}

function sigkey(v: { lhsArgs?: arg[], args?: arg[] }): string {
    const t = (a: arg) => pType(a.type?.type) + (a.mods.has('QuestionMark') || a?.defVal ? '?' : a.mods.has('InfiniteArguments') ? '..' : '');
    return (v.lhsArgs ?? []).map(t).join(',') + '|' + (v.args ?? []).map(t).join(',');
}

// matching ovld proc type signatures error
function canOvld(n: string, c: Complex): boolean {
    const prev = avail().filter(e => e?.name === n) as NonNullable<vtype>[];
    if (!['Procedure', 'Algorithm', 'Function'].includes(c.type) || !prev.every(e => e.pType === 'Procedure') || !prev[0].ovld) return false;
    const k = sigkey(procsig(c));
    return prev.every(e => sigkey(e) !== k);
}

// can a value of PET 'got' be stored in something declared as 'want'? (* means unknown until runtime)
function assignable(want: string, got: string, nil = false): boolean {
    if (got === 'Nil' || got === 'Lack') return nil || want === '*' || want === 'Nothing'; // nil and lack only fit .cannil (or untyped) places
    return want === '*' || got === '*' || !PETS.includes(want) || want === got;
}

function MacroComb(LHS: Token, RHS: Token): Token[] {
    type TOKA = [`${TokenType}`, `${TokenType}`, `${TokenType}`];
    const combinations: TOKA[] = [
        ['AssignmentOperator', 'AssignmentOperator', 'Equality'],
        ['Exclamation', 'AssignmentOperator', 'Inequality'],
        ['RightAngleBracket', 'RightAngleBracket', 'PrintOverride'],
        ['Modulo', 'Modulo', 'DivisibleBy'],
        ['Exclamation', 'AssignmentOperator', 'Inequality'],
        ['KineticTypeChain', 'KineticTypeChain', 'AnonymousProcedure'],
        ['Context', 'Context', 'FullContext'],
        ['RightAngleBracket', 'AssignmentOperator', 'GreaterThanOrEqualTo'],
        ['LeftAngleBracket', 'AssignmentOperator', 'LessThanOrEqualTo']
    ];
    const lt: string = LHS.type;
    const rt: string = RHS.type;
    const comb: TOKA | undefined = combinations.find(e => e[0] === lt && e[1] === rt);

    if(lt === 'Literal' && (rt === 'Literal' || rt === 'Number')) return Lexer(LHS.val + RHS.val);
    if(RHS.type === 'Comma') return [LHS];
    if(!comb) return [LHS, RHS];
    else return [{ type: comb[2], ln: LHS.ln as number, col: LHS.col as number }];
}

// after the name of a made type: its [E], .ktypes, then the variable's name and = (r[int] var = 5)
function typedHead(lexer: Token[], at: number): boolean {
    let k = at;
    while(lexer[k] && (['TypeArray', 'Indexing', 'KineticTypeChain', 'KineticTypeValue', 'QuestionMark', 'Backslash', 'CurlyBlock'].includes(lexer[k].type) 
            || (lexer[k].type === 'Block' && lexer[k - 1]?.type === 'KineticTypeValue'))) k++;
    return lexer[k]?.type === 'Literal' && lexer[k + 1]?.type === 'AssignmentOperator';
}

function pathName(path: Token[]): string {
    // the path alternates names and :
    if(path.length === 0 || path.length % 2 === 0 || path.some((t, n) => (n % 2 === 1) !== (t.type === 'ObjectAccess'))) return 'glob';
    const text = path.map(t => t.type === 'ObjectAccess' ? ':' : t.type === 'Global' ? 'glob' : t.type === 'Literal' ? 
        (t as TokenValueNode<TokenType.Literal>).val : (attbtc(t.type.slice(0, -8)) ?? t.type));
    return (path[0].type === 'Literal' ? 'glob ' : '') + text.join(' ');
}

// is the path starting before at the place a relative is made in (glob : a :: r, p1 & p2 :: m)?
function headsRelative(lexer: Token[], at: number): boolean {
    let k = at;
    while(lexer[k] && (['Literal', 'ObjectAccess', 'Global', 'And'].includes(lexer[k].type) || lexer[k].type.endsWith('DataType'))) k++;
    return lexer[k]?.type === 'RelativeCreation';
}

// where a relative lives: the path written in front of :: (num :: r, glob : a :: r), glob when there is none
function relParent(lexer: Token[], at: number): string {
    const ok = (t?: Token) => !!t && ['Literal', 'ObjectAccess', 'Global', 'And'].includes(t.type) || !!t?.type.endsWith('DataType');
    let k = at;
    while (ok(lexer[k])) k--;
    // a merged type has multiple parents eg: special & num :: uom
    const parts: Token[][] = [[]];
    for (const t of lexer.slice(k + 1, at + 1)) 
        t.type === 'And' ? parts.push([]) : parts.at(-1)!.push(t);
    return parts.map(pathName).join(' & ');
}

function TG<T>(obj: Any, KC: keyof T): obj is T { // type guard function (KC is a key check)
    return obj && typeof obj === 'object' && KC in obj;
}

function splitByCase(inp: string): string[] {
    return inp.split(/(?=[A-Z])(?<=[a-z])/g);
}

// the operators that can be written in front of =
const SUGAR: Record<string, string> = { Plus: '+', Hyphen: '-', Asterisk: '*', ForwardSlash: '/', Power: '^', ProcedureAccess: '_', ValueAccess: '#', AtSymbol: '@' };
const PETS = ['Number', 'String', 'Array', 'Association', 'Boolean', 'Relative', 'Procedure', 'Nil', 'Lack'];

// the declared types of the procedures whose bodies are being parsed (for the association literals after 'rn')
// what the procedure being parsed may return (anon: a bare block, anything goes)
type RetSig = { anon?: true, fn?: boolean, rt?: string, rtc?: Complex, rtn?: string };
const retRT: RetSig[] = [];
let pendingRT: RetSig | undefined; // set by whoever parses a procedure body, taken by the Block that is that body
const retSigOf = (s?: Partial<NonNullable<vtype>>): RetSig | undefined => 
    s && (s.fn || s.rt !== undefined) ? { fn: s.fn, rt: s.rt, rtc: s.rtc, rtn: s.rtn } : undefined;
const procPath: string[] = [];
const selfCalls: { name: string, recur: boolean }[] = []; // the procedures being parsed: one that calls itself needs .recur

// the '{...}' being parsed: the highest '$n' its body uses and which of them are taken by reference (*$)
const anonCtx: { max: number, byref: Set<number> }[] = [];
// $name states: the ones of each block being parsed ('seen' are the ones already passed) and the procedure level they belong to
const stateFrames: { names: Set<string>, seen: Set<string>, proc: number }[] = [];


// the arguments a '{...}' takes before it is parsed: the highest $n in it (not counting the {...} inside it) and the ones taken by reference
function scanAnon(toks: Token[], out = { max: 0, byref: new Set<number>() }): { max: number, byref: Set<number> } {
    for (let i = 0; i < toks.length; i++) {
        const t = toks[i];
        if (t.type === 'SelfParameter' || (t.type === 'Asterisk' && toks[i + 1]?.type === 'SelfParameter' && toks[i + 1].ln === t.ln && toks[i + 1].col === (t.col as number) + 1)) {
            const r = selfRun(toks, i);
            out.max = Math.max(out.max, r.n);
            if (r.byref)
                out.byref.add(r.n);
            i = r.next - 1;
        } else if (t.type !== 'CurlyBlock' && Array.isArray((t as Any).vals)) scanAnon((t as Any).vals, out);
    }
    return out;
}

function selfRun(t: Token[], i: number): { n: number, byref: boolean, next: number } {
    const adj = (k: number) => t[k + 1]?.ln === t[k].ln && t[k + 1]?.col === (t[k].col as number) + 1;
    const byref = t[i].type === 'Asterisk';
    if (byref) i++;
    let n = 1;
    if (t[i + 1]?.type === 'Number' && adj(i)) {
        n = Number((t[i + 1] as TokenValueNode<TokenType.Number>).val);
        if (!Number.isInteger(n) || n < 1) 
            excParse("UnexpectedToken", ['Number', 'argument number'], t[i + 1].ln as number, (t[i + 1].col as number) - 1);
        i += 2;
    } else {
        while (t[i + 1]?.type === 'SelfParameter' && adj(i)) { 
            n++; 
            i++; 
        } 
        i++;
    }
    return { n, byref, next: i };
}

// association literals met outside a declaration, parsed without slot types until the type they are given to is known
const rawAssoc = new WeakMap<object, Token>();
const subInfos = new WeakMap<object, [RelInfo, string]>(); // an access node x : sub --> what the sub relative has (to check x : sub # a) and its path

// the types the user made: a relative with a reference value is the type of that value (r var = 5)
const userTypes = new Map<string, Complex>();
const relParents = new Map<string, string[]>();
const relScope = new Map<string, number>();
const relEtypes = new Map<string, NonNullable<CustomRelative['etypes']>>();
const relParams = new Map<string, NonNullable<CustomRelative['param']>>();
const opaqueRels = new Set<string>();
let isSourceFile = false;
const setSourceFile = (is: boolean): void => { isSourceFile = is; };

type RelInfo = { consts: Map<string, string>, procs: Map<string, NonNullable<vtype>>, subrels: Map<string, RelInfo>, tprops?: Map<string, string> };
const relatives = new Map<string, RelInfo>();
const cloneInfo = (i: RelInfo): RelInfo => ({ 
    consts: new Map(i.consts), procs: new Map(i.procs), 
    subrels: new Map([...i.subrels].map(([k, v]) => [k, cloneInfo(v)])), ...(i.tprops ? { tprops: new Map(i.tprops) } : {}) 
});
const varInfo = new WeakMap<object, RelInfo>(); // a variable that was given members of its own (n : sub += ...) has its own copy of what its relative has
const infoOf = (name: string, rel: string): RelInfo | undefined => {
    const v = avail().find(e => e?.name === name);
    return (v && varInfo.get(v)) || relatives.get(rel);
};
// what a body is written inside of (#x is the property x of it): the members known so far and the relative's name
const relCtx: [RelInfo, string][] = [];
const litInfo = new WeakMap<object, { info: RelInfo, ctx?: string }>(); // the members of a relative literal '\: ... ;'
const litCtx: (string | undefined)[] = []; // the .ctx(;name) of the rel being declared

// deno-lint-ignore no-explicit-any
function typeOf(n: any): string { // the PET of a built AST node ('*' when it can't be known before runtime)
    const kind = Object.keys(n).find(k => k !== 'l' && k !== 'c') as string;
    const payload = n[kind];
    if(payload && typeof payload === 'object' && payload.rt) return payload.rt;
    if(kind === 'Character') return 'String';
    if(kind === 'Nil' || kind === 'Lack') return kind;
    if(kind === 'Literal') return PETS.includes(payload?.pType) ? payload.pType : '*';
    return PETS.includes(kind) ? kind : '*';
}

function posOf(n: Any): [number, number] {
    if(typeof n?.type === 'string') return [n.ln, n.col];
    const k = Object.keys(n).find(k => k !== 'l' && k !== 'c') as string;
    return [n.l ?? n[k]?.l ?? 0, n.c ?? n[k]?.c ?? 1];
} function unexpected(n: Any, arg2 = 'Expression'): never {
    const [l, c] = posOf(n);
    return excParse("UnexpectedToken", [n?.type ?? Object.keys(n)[0], arg2], l, c - 1, /\S/);
}

// does an association literal have a label row?
function hasLabels(block: TokenMultiValueNode<TokenType.AssocBlock>): boolean {
    const vs = (block.vals as Token[]).filter(t => t.type !== 'LineBreak' && t.type !== 'Delimiter');
    return vs[0]?.type === 'ValueAccess' && vs[1]?.type === 'ValueAccess';
}

function resolveType(spec: OpSpec, lt: string, rt: string): string | undefined {
    // assoc # label is the labeled association
    if(spec.kind === 'access') return spec.key === 'ObjAcc' ? 'Relative' : spec.key === 'ValAcc' && lt === 'Association' ? 'Association' : '*';

    if(spec.kind === 'query') return lt === 'Association' || lt === '*' ? 'Array' : undefined;
    const rule = (TEXPRS as Record<string, unknown>)[spec.key] as Record<string, Record<string, string>> | string | undefined;
    if(rule === undefined) return '*';
    if(typeof rule === 'string') return rule;
    if(lt === '*' || rt === '*') return spec.kind === 'compare' ? 'Boolean' : '*';
    const row = rule[lt] ?? rule['*'];
    return row?.[rt] ?? row?.['*'];
}

// turns a raw token into an AST node (names on either side of an access operator stay plain names)
const operand = (tk: Any, access: boolean, left = false): Any => {
    if(typeof tk?.type !== 'string') return tk;
    if(access && tk.type === 'Literal') {
        const known = left ? avail().find(e => e?.name === tk.val) : undefined;
        // a variable of a relative, or the relative itself
        const rel = known?.rel ?? (left && !known && relatives.has(tk.val) ? tk.val : undefined);
        if(left && !known && !rel) vcheck(tk.val, tk.ln as number, tk.col as number); // neither: it doesn't exist

        return { Literal: { name: tk.val, pType: known?.pType ?? '*', 
                ...(known?.keys !== undefined ? { keys: known.keys } : {}),
                ...(rel ? { rel } : {}) }, l: tk.ln, c: tk.col };
    }
    
    return Parser([tk as Token])[0] ?? unexpected(tk);
};

// A call starts with '_name' or 'glob _ name'; returns the index of the name token, or -1 when 'at' isn't the start of a call.
// 'attached' additionally requires the '_' to touch the name (_a, not _ a): used after a value, where a spaced '_ a' is relative access.
function callHead(tokens: Token[], at: number, attached = false): number {
    const [t, nx] = [tokens[at], tokens[at + 1]];
    if(t?.type === 'Global') return nx?.type === 'ProcedureAccess' && tokens[at + 2]?.type === 'Literal' ? at + 2 : -1;
    if(t?.type !== 'ProcedureAccess' || nx?.type !== 'Literal') return -1;
    return !attached || (nx.ln === t.ln && nx.col === (t.col as number) + 1) ? at + 1 : -1;
}

// main types that take an encapsulated '[T]'; for any other type a bracket after it can only be a default value
const ENCAPS = new Set(['Array', 'Vector', 'Collection', 'Union', 'Procedure', 'Algorithm', 'Anonymous', 'Association']);
// non encapsulating types (ie the rest)
const NOT_ENCAPS = new Set(['Number', 'Integer', 'Decimal', 'String', 'Character', 'Boolean', 'Value', 'Ambiguous', 'Function', 'Regex', 'CodeMacro', 'UnitOfMeasurement', 'Special', 'Relative']);

let inArg = 0; // depth of <...> argument lists being skipped

function Parser(lexer: Token[], reparse?: boolean): AST<TokenType>[] {
    let consumed = 0;
    let note = 0; // number of ternary elses
    function inTBranch<T>(stop: boolean, f: () => T): T {
        const prev = note;
        note = stop ? 1 : 0;
        try { return f(); } 
        finally { note = prev; }
    }

    // 'unary' reads only the closest element: one value and its tightest postfix chain (indexing, access, queries)
    function createEXPR(cpos: number, tokens = lexer, unary = false, proc = false): Expression | [Ternary] {
        const finalExpr: (Token | AST<TokenType.Call>)[] = [];
        let i = cpos;
        let VFE = true;
        let ternary = false;
        const rtokens = tokens;
        while(rtokens[i] && (FListFE.includes(rtokens[i].type.toLowerCase()) || callHead(rtokens, i) > -1 ||
            (rtokens[i].type === 'Global' && ['ObjectAccess', 'ValueAccess'].includes(rtokens[i + 1]?.type)) ||
            (rtokens[i].type === 'Context' && rtokens[i + 1]?.type === 'ValueAccess' && rtokens[i + 1].col === (rtokens[i].col as number) + 1) ||
            (rtokens[i].type === 'Context' && relCtx.length > 0 && ['ValueAccess', 'ProcedureAccess', 'ObjectAccess'].includes(rtokens[i + 1]?.type)) || // ; on its own
            (rtokens[i].type === 'Context' && ['Literal', 'ObjectAccess', 'DeContext'].includes(rtokens[i + 1]?.type) && rtokens[i + 1].col === (rtokens[i].col as number) + 1) ||
            rtokens[i].type === 'SubRelative')) {
            const tt: string = rtokens[i].type;
            if(tt === 'QuestionMark') {
                ternary = true;
                break;
            }

            if (VFE && tt === 'SubRelative') {
                finalExpr.push(RelLiteral(rtokens[i++] as TokenMultiValueNode<TokenType.SubRel>, litCtx.at(-1)) as never);
                VFE = false;
                continue;
            }

            // ;type, ;:s, ;<-, s, and :s in a value slot, inside a relative's body: a context (or a sub relative of it) to access something of
            if (VFE && relCtx.length) {
                const wide = (k: number) => rtokens[k].type === 'DeContext' ? 2 : 1;
                const glued = (k: number) => 
                    !!rtokens[k + 1] && rtokens[k + 1].ln === rtokens[k].ln && 
                    rtokens[k + 1].col === (rtokens[k].col as number) + wide(k);

                const [cur, curName] = relCtx.at(-1)!;
                const isAccess = (k: number) => ['ValueAccess', 'ProcedureAccess', 'ObjectAccess'].includes(rtokens[k]?.type);
                // a context or sub relative standing for itself, to be accessed: ';<- # a', 's : t'
                const receiver = (info: RelInfo, name: string, at: Token, extra: object): void => {
                    if(!isAccess(i)) excParse("RelativeAsValue", [name], at.ln as number, (at.col as number) - 1);
                    const node = { Literal: { name, pType: 'Relative', ctx: true, ...extra }, l: at.ln, c: at.col } as never;
                    subInfos.set(node, [info, name]);
                    finalExpr.push(node);
                    VFE = false;
                };
                const sub = (name: TokenValueNode<TokenType.Literal>): void => {
                    const inf = cur.subrels.get(name.val);
                    if(!inf) excParse("InexistentRelativeMember", [curName, 'sub relative', name.val], name.ln as number, (name.col as number) - 1);
                    i += tt === 'Context' ? 3 : (tt === 'ObjectAccess' ? 2 : 1);
                    receiver(inf!, name.val, name, { sub: true });
                };
                if (tt === 'Context' && rtokens[i + 1]?.type === 'Literal' && glued(i) && relatives.has((rtokens[i + 1] as TokenValueNode<TokenType.Literal>).val)) {
                    i++;
                    continue;
                } else if (tt === 'Context' && rtokens[i + 1]?.type === 'ObjectAccess' && glued(i) && rtokens[i + 2]?.type === 'Literal' && glued(i + 1)) {
                    sub(rtokens[i + 2] as TokenValueNode<TokenType.Literal>); 
                    continue;
                } else if (tt === 'ObjectAccess' && rtokens[i + 1]?.type === 'Literal' && glued(i)) {
                    sub(rtokens[i + 1] as TokenValueNode<TokenType.Literal>);
                    continue;
                } else if (tt === 'Literal' && cur.subrels.has((rtokens[i] as TokenValueNode<TokenType.Literal>).val) && !exists((rtokens[i] as TokenValueNode<TokenType.Literal>).val)) {
                    sub(rtokens[i] as TokenValueNode<TokenType.Literal>); 
                    continue;
                } else if (tt === 'Context' && isAccess(i + 1) && !(rtokens[i + 1].type !== 'ObjectAccess' && rtokens[i + 2]?.type === 'Literal' && glued(i + 1) && glued(i))) {
                    receiver(cur, curName, rtokens[i++], { outer: 0 });
                    continue;
                } else if (tt === 'Context' && rtokens[i + 1]?.type === 'DeContext' && glued(i)) {
                    let k = i + 1, n = 0;
                    while (rtokens[k]?.type === 'DeContext' && (n === 0 || glued(k - 1))) {
                        n++;
                        k++;
                    }
                    // one context outside the outermost relative is 'glob' (it has no properties: its variables are sub relatives, 'glob : x')
                    const out = relCtx.at(-1 - n) ?? (relCtx.length === n ? [{ consts: new Map(), procs: new Map(), subrels: new Map() } as RelInfo, 'glob'] as [RelInfo, string] : undefined);
                    if (!out) excParse("ExceededGlobContext", [], rtokens[i].ln as number, (rtokens[i].col as number) - 1);
                    if (out![1] === 'glob' && rtokens[k]?.type === 'ObjectAccess' && rtokens[k + 1]?.type === 'Literal') {
                        finalExpr.push({ ...rtokens[k + 1], glob: true } as unknown as Token);
                        VFE = false;
                        i = k + 2;
                        continue;
                    }
                    const at = rtokens[i]; 
                    i = k;
                    receiver(out![0], out![1], at, { outer: n });
                    continue;
                }
            }

            // #x (no space) implies r#x (or r # x), where r is the custom relative name
            if(VFE && tt === 'Context' && rtokens[i + 1]?.type === 'ValueAccess') i++; // ;#x is #x: the context is the current one
            if(VFE && relCtx.length && rtokens[i].type === 'ValueAccess' && rtokens[i + 1]?.type === 'Literal' 
            && rtokens[i + 1].ln === rtokens[i].ln && rtokens[i + 1].col === (rtokens[i].col as number) + 1) {
                const name = rtokens[i + 1] as TokenValueNode<TokenType.Literal>;
                const [cur, curName] = relCtx.at(-1)!;
                if(!cur.consts.has(name.val) && !cur.procs.has(name.val)) 
                    excParse("InexistentRelativeMember", [curName, 'property', name.val], name.ln as number, (name.col as number) - 1);
                finalExpr.push({ Literal: 
                    { name: name.val, pType: cur.consts.get(name.val) ?? 'Procedure', ctx: true }, 
                    l: name.ln, c: name.col 
                } as never);
                i += 2;
                VFE = false;
                continue;
            }

            // $, $$, $3, and *$ (by reference) in a value slot: one argument of the anon this is written in
            if(VFE && (tt === 'SelfParameter' || 
                (tt === 'Asterisk' && rtokens[i + 1]?.type === 'SelfParameter' && rtokens[i + 1].ln === rtokens[i].ln 
                && rtokens[i + 1].col === (rtokens[i].col as number) + 1))) {
                const { n, byref, next } = selfRun(rtokens, i);
                finalExpr.push({ type: 'SelfParameter', val: String(n), byref, ln: rtokens[i].ln, col: rtokens[i].col } as unknown as Token);
                i = next;
                VFE = false;
                continue;
            }

            // an Indexing token (a[0]) fills an operator slot, and the slot after it is an operator slot as well
            if(i > cpos && rtokens[i - 1]?.type === 'Indexing' && VFE) VFE = false;
            if(unary && !VFE && tt !== 'Indexing' && ~LEVELS[0].includes(tt)) break;
            // ^^ after the operand in a proc call only its postfix chain belongs to it

            // '_name args...' in a value slot is a call; nested calls bind tighter: '_a 1 _b 2 3' is '_a 1 \(_b 2 3)'
            if(VFE && callHead(rtokens, i) > -1) {
                const [call, next] = callAt(rtokens, i);
                finalExpr.push(call);
                i = next;
                VFE = false;
                continue;
            }

            // 'var _ method args' is a call of one of the methods of var's relative ('math _ sqrt 9' for a functional type)
            // the receiver may be a path of sub relatives: a : b : c _ p
            if(!VFE && tt === 'ProcedureAccess' && callHead(rtokens, i) > -1) {
                let st = finalExpr.length - 1;
                while (st >= 2 && (finalExpr[st - 1] as Token)?.type === 'ObjectAccess' && (finalExpr[st - 2] as Token)?.type === 'Literal')
                    st -= 2;
                const chain = finalExpr.slice(st) as Token[];
                const rn = chain[0]?.type === 'Literal' ? (chain[0] as TokenValueNode<TokenType.Literal>).val : undefined;
                const known = rn ? avail().find(e => e?.name === rn) : undefined;
                const relName = known?.rel ?? (rn && !known && relatives.has(rn) ? rn : undefined);
                let info = relName ? ((known && varInfo.get(known)) || relatives.get(relName)) : undefined;
                const path = relName ? [relName] : [];
                for (let k = 2; info && k < chain.length; k += 2) {
                    const sub = (chain[k] as TokenValueNode<TokenType.Literal>).val;
                    info = info.subrels.get(sub);
                    path.push(sub);
                }
                const method = info?.procs.get((rtokens[i + 1] as TokenValueNode<TokenType.Literal>).val);
                if (info && !method && path.length > 1 && chain.at(-1)?.type === 'Literal') {
                    const q = rtokens[i + 1] as TokenValueNode<TokenType.Literal>;
                    excParse("InexistentRelativeMember", [path.join(' : '), 'method', q.val], q.ln as number, (q.col as number) - 1);
                }
                if (method && chain.at(-1)?.type === 'Literal') {
                    const left = known ? BPREMoDbDMAS([chain[0]] as Expression) : undefined;
                    finalExpr.splice(st);
                    const [call, next] = callAt(rtokens, i, left, [method], path.join(' : '));
                    finalExpr.push(call);
                    i = next;
                    continue;
                }
            }

            // an attached '_name' after a value is a call: if 'name' takes a left-hand argument ('.lhs(...)') the value before it is that
            // argument ('x _p y z'), otherwise it starts the next argument instead of being relative access ('r _ p')
            if(!VFE && callHead(rtokens, i, true) > -1) {
                const nm = rtokens[callHead(rtokens, i, true)] as TokenValueNode<TokenType.Literal>;
                const lhsN = Math.max(0, ...avail().filter(x => x?.name === nm.val && x.pType === 'Procedure').map(x => x?.lhs ?? 0));
                if(lhsN === 0) break;
                if(lhsN > 1) excParse("MultipleLhsArguments", [nm.val, String(lhsN)], nm.ln as number, (nm.col as number) - 1);
                const k = (finalExpr.at(-1) as Token | undefined)?.type === 'Indexing' ? 2 : 1; // 'a[0] _f' takes the indexed value
                const leftToks = finalExpr.splice(finalExpr.length - k, k);
                const [call, next] = callAt(rtokens, i, BPREMoDbDMAS(leftToks as Expression));
                finalExpr.push(call);
                i = next;
                continue;
            }

            // # reaches constants, and a variable is a sub relative: 'glob # x' has no such member
            if(VFE && tt === 'Global' && rtokens[i + 1]?.type === 'ValueAccess') {
                const m = rtokens[i + 2];
                if(m?.type !== 'Literal') unexpected(rtokens[i + 1]);
                excParse("InexistentRelativeMember", ['glob', 'constant', (m as TokenValueNode<TokenType.Literal>).val], m.ln as number, (m.col as number) - 1);
            }

            // 'glob : x' is the global variable x, even where a relative's member has the same name
            if(VFE && tt === 'Global' && rtokens[i + 1]?.type === 'ObjectAccess' && rtokens[i + 2]?.type === 'Literal') {
                finalExpr.push({ ...rtokens[i + 2], glob: true } as Token);
                VFE = false;
                i += 3;
                continue;
            }

            // inside a ternary branch the first `:` ends the branch (relative access there needs an escaped block)
            if(note && !VFE && tt === 'ObjectAccess') break;

            // a token that doesn't fit the current slot ends this expression
            if(!(VFE ? VListFE : OListFE).includes(tt.toLowerCase())) break;
            
            finalExpr.push(rtokens[i]);
            VFE = !VFE;
            i++;
        }
        if (ternary) {
            const q = rtokens[i];
            if (finalExpr.length === 0) unexpected(q);

            const cond = BPREMoDbDMAS(finalExpr as Expression);
            const next = rtokens[i + 1];
            const elvis = next?.type === 'ObjectAccess' && next.ln === q.ln && next.col === (q.col as number) + 1;
            const branch = (from: number, stop: boolean): [AST<TokenType>[], number] => {
                if (!rtokens[from]) excParse("ExpectedToken", ['Expression', q.type, 'end of line'], q.ln as number, (q.col as number) - 1);

                return inTBranch(stop, () => {
                    const e = createEXPR(from, rtokens) as Expression;
                    const used = consumed;
                    if (e.length === 0) unexpected(rtokens[from]);
                    return [BPREMoDbDMAS(e), used];
                })
            };

            let j = (i + 1) + (elvis ? 1 : 0);
            let action: AST<TokenType>[] | undefined;
            if (!elvis) {
                const [a, used] = branch(j, true);
                action = a;
                j += used;
                if(rtokens[j]?.type !== 'ObjectAccess')
                    excParse("ExpectedToken", [':', q.type, rtokens[j]?.type ?? 'end of line'], (rtokens[j] ?? q).ln as number, ((rtokens[j] ?? q).col as number) - 1);
                j++;
            }
            const [otherwise, usedElse] = branch(j, note > 0);
            const [ta, te] = [typeOf((action ?? cond)[0]), typeOf(otherwise[0])];
            consumed = j + usedElse - cpos;
            return [{ [TokenType.Ternary]: {
                if: cond, ...(action ? { action } : {}), else: otherwise,
                l: q.ln, col: q.col, rt: ta === te ? ta : '*'
            } }] as unknown as Expression;
        }
        consumed = i - cpos;
        return finalExpr as Expression;
    }

    let lexerPos = 0;
    const output: AST<TokenType>[] = [];
    let curToken: Token = lexer[lexerPos];

    const frame = { names: new Set<string>(), seen: new Set<string>(), proc: retRT.length };
    lexer.forEach((t, q) => {
        if(t.type !== 'Reference' || ['Jump', 'Regress'].includes(lexer[q - 1]?.type)) return;
        const nm = (t as TokenValueNode<TokenType.Ref>).val;
        if(frame.names.has(nm) || stateFrames.some(f => f.proc === frame.proc && f.names.has(nm))) 
            excParse("DuplicateState", [nm], t.ln as number, (t.col as number) - 1);
        frame.names.add(nm);
    });
    stateFrames.push(frame);

    if (!reparse && scope === 0) {
        const found = new Map<string, NonNullable<vtype>[]>();
        hoistFind = (name: string) => {
            if (found.has(name)) return found.get(name);
            const out: NonNullable<vtype>[] = [];
            found.set(name, out);
            lexer.forEach((t, i) => {
                if (t.type !== 'Literal' || (t as TokenValueNode<TokenType.Literal>).val !== name || lexer[i + 1]?.type !== 'AssignmentOperator') 
                    return;
                let st = i;
                while (st > 0 && !['LineBreak', 'Delimiter'].includes(lexer[st - 1].type)) st--;
                if (!['ProcedureDataType', 'AlgorithmDataType', 'FunctionDataType'].includes(lexer[st]?.type)) 
                    return;
                const [ctype] = EKT(lexer.slice(st, i));
                if (ctype) 
                    out.push({ name, pType: 'Procedure', ...procsig(ctype) } as NonNullable<vtype>);
            });
            return out;
        };
    }

    function ArgsParse(args: Token[], at: Token): arg[] {
        const out: arg[] = [];
        const argMods = [TokenType.QuestionMark, TokenType.Asterisk, TokenType.InfArg, TokenType.Unary];
        let ia = 0;
        while(ia < args.length) {
            let depth = 0;
            let j = ia;
            const isType = (e: Token, n: number) => 
                e.type === 'Literal' && (userTypes.has((e as TokenValueNode<TokenType.Literal>).val) || 
                    relatives.has((e as TokenValueNode<TokenType.Literal>).val)) && 
                    args.slice(ia, n).every(t => argMods.includes(t.type));

            for(; j < args.length && !(depth === 0 && args[j].type === 'Literal' && !isType(args[j], j)); j++) {
                if(args[j].type === 'LeftAngleBracket') depth++;
                else if(args[j].type === 'RightAngleBracket') depth--;
            }
            const typeToks = args.slice(ia, j);

            // a functional type has no values to pass
            const noVal = typeToks.find(t => t.type === 'Literal' && 
                relatives.has((t as TokenValueNode<TokenType.Literal>).val) && !userTypes.has((t as TokenValueNode<TokenType.Literal>).val));
            if(noVal) 
                excParse("FunctionalType", [(noVal as TokenValueNode<TokenType.Literal>).val], noVal.ln as number, (noVal.col as number) - 1);
            if(j >= args.length || typeToks.length === 0)
                excParse("ExpectedToken", ['Literal', 'argument name', args[j]?.type ?? 'end of arguments'], (args[j - 1] ?? args[0]).ln as number, ((args[j - 1] ?? args[0]).col as number) - 1);
            // [value] between the type and the name is the default value; it lexes like an encapsulated type (arr[int]), so the
            // first bracket right after a main type that takes [T] stays part of the type; any other bracket at depth 0 is the default
            const nested: boolean[] = []; // is the token inside a nested <...> (a procedure typed argument)
            let bd = 0;
            for(const e of typeToks) {
                if(e.type === 'LeftAngleBracket') { nested.push(true); bd++; }
                else if(e.type === 'RightAngleBracket') { bd--; nested.push(true); }
                else nested.push(bd > 0);
            }
            const encap = ENCAPS.has(typeToks[0]?.type.slice(0, -8)) && ['Array', 'TypeArray'].includes(typeToks[1]?.type);
            const dvi = typeToks.findIndex((e, ti) => !nested[ti] && (e.type === 'Array' || e.type === 'TypeArray') && !(encap && ti === 1));
            const dv = typeToks[dvi] as TokenMultiValueNode<TokenType.Array> | undefined;
            const t = EKT(typeToks.filter((e, ti) => nested[ti] || (!argMods.includes(e.type) && ti !== dvi)));
            checkEtypes(t[0], (args[j] as Token).ln as number, ((args[j] as Token).col as number) - 1);
            const a: arg = { type: t[0], mods: new Set<string>(typeToks.filter((e, ti) => !nested[ti] && argMods.includes(e.type)).map(e => e.type)), name: (args[j] as TokenValueNode<TokenType.Literal>).val };
            
            if(a.type?.type === 'Association' && a.type.etypes?.length && !a.type.etypes.some(sl => sl.type.startsWith('@')))
                excParse("InaccessibleAssociation", [a.name], (args[j] as Token).ln as number, ((args[j] as Token).col as number) - 1);

            out.push(a);
            ia = j + 1;
            if(dv) {
                const only = dv.vals.length === 1 ? dv.vals[0] : undefined;
                if (only?.type === 'AssociationBlock' && a.type?.type === 'Association') {
                    a.defVal = [{ [TokenType.Association]: { ...AssocParse(a.type.etypes ?? [], only as TokenMultiValueNode<TokenType.AssocBlock>), l: only.ln as number, c: only.col as number } }] as unknown as AST<TokenType>[];
                } else {
                    const de = createEXPR(0, dv.vals) as Expression;
                    if(consumed < dv.vals.length) unexpected(dv.vals[consumed]);
                    a.defVal = BPREMoDbDMAS(de);
                }
            }
        }
        return out;
    }

    function checkEtypes(c: Complex | undefined, line: number, col: number): void {
        if (!c) return;
        const n = (c.etypes?.length ?? 0) - (c.rel ? userTypes.get(c.rel)?.etypes?.length ?? 0 : 0);
        // the ones the reference type brings with it are not the user's
        if(n && (c.rel ? !relEtypes.has(c.rel) : NOT_ENCAPS.has(c.type))) 
            excParse("ExtraEncapsulatedType", [c.rel ?? c.type, '0'], line, col); // takes none, but got some
        const decl = c.rel ? relEtypes.get(c.rel) : undefined;
        if (!decl) return;
        const need = decl.filter(d => !d.mod).length;
        if (n < need) 
            excParse("MissingEncapsulatedType", [c.rel!, decl[n].name], line, col);
        if(n > decl.length && !decl.some(d => d.mod === '??')) 
            excParse("ExtraEncapsulatedType", [c.rel!, String(decl.length)], line, col);
    }

    function EKT(complex: Token[], allowKey = false): Complex[] {
        const cur: Complex[] = [];
        let curAssoc = false; // is the main type being read an association (its [...] may contain @ keys)
        function last<T>(e: T[]): T { return e.at(-1)!; }
        let i = 0;
        while (i < complex.length) {
            // a relative written with the place it lives at: num : r, glob : r, num : int : r
            if(complex[i].type === 'Literal' || complex[i].type === 'Global' || complex[i].type.endsWith('DataType')) {
                if(complex[i].type === 'Global' && complex[i + 1]?.type !== 'ObjectAccess')
                    excParse("FunctionalType", ['glob'], complex[i].ln as number, (complex[i].col as number) - 1);
                let pe = i;
                while(complex[pe + 1]?.type === 'ObjectAccess' && 
                    (complex[pe + 2]?.type === 'Literal' || complex[pe + 2]?.type.endsWith('DataType'))) pe += 2;
                const last = complex[pe] as TokenValueNode<TokenType.Literal>;
                const isRel = userTypes.has(last.val) && last.type === 'Literal';
                if (pe > i && (isRel || last.type.endsWith('DataType'))) {
                    const prefix = complex.slice(i, pe - 1); // path in front of name
                    const [l, c] = [last.ln as number, (last.col as number) - 1];
                    const dts = prefix.filter(t => t.type.endsWith('DataType')).map(t => t.type.slice(0, -8));
                    const viaGlob = prefix[0].type === 'Global';
                    if(viaGlob) prefix.splice(0, 2);
                    // a type that sits under another is only reached through it --> glob:assoc is invalid, but glob:rel:assoc is
                    if(viaGlob && !prefix.length && last.type.endsWith('DataType') && HIERARCHY[last.type.slice(0, -8)])
                        excParse("InexistentRelativeMember", ['glob', 'type', attbtc(last.type.slice(0, -8)) ?? last.type.slice(0, -8)], l, c);
                    const bad = prefix.some((t, n) => n % 2 === 0 && !(t.type.endsWith('DataType') || (n === 0 && t.type === 'Literal')));
                    const chain = last.type.endsWith('DataType') ? [...dts, last.type.slice(0, -8)] : dts;
                    for (let n = 1; n < chain.length; n++)
                        if (!HIERARCHY[chain[n]]?.includes(chain[n - 1]))
                            excParse("InexistentRelativeMember", [attbtc(chain[n - 1]) ?? chain[n - 1], 'type', attbtc(chain[n]) ?? chain[n]], l, c);

                    if (isRel && relParents.has(last.val)) {
                        const want = relParents.get(last.val);
                        const got = prefix.at(-1)?.type.endsWith('DataType') ? pathName([prefix.at(-1)!]) : pathName(prefix);
                        if (bad || !want?.includes(got)) 
                            excParse("InexistentRelativeMember", [pathName(prefix), 'type', last.val], l, c);
                    } else if (bad) unexpected(complex[i]);
                    i = pe;
                }
            }
            const ct: string = complex[i].type;
            if (ct === 'AtSymbol') {
                if (!allowKey) excParse("IllegalAssociationKey", [], complex[i].ln!, complex[i].col!);
                const t = complex[i + 1];
                const tn = t.type.slice(0, -8);
                if (!t || t.type.slice(-8) !== 'DataType') 
                    excParse("ExpectedToken", ["Data Type", "@", t?.type ?? 'nothing'], (t ?? complex[i]).ln!, (t ?? complex[i]).col! - 1);
                
                cur.push({ type: '@' + tn, ktypes: [], etypes: [], args: ['Procedure', 'Algorithm', 'Function'].includes(tn) ? <arg[]>[] : undefined });
                i++; // the data type token after '@' is already read
            } else if (ct.slice(-8) === 'DataType') {
                const t = ct.slice(0, -8);
                curAssoc = t === 'Association';
                cur.push({ type: t, ktypes: [], etypes: [], args: ['Procedure', 'Algorithm', 'Function'].includes(t) ? <arg[]>[] : undefined });
            } else if (ct === 'Literal' && userTypes.has((complex[i] as TokenValueNode<TokenType.Literal>).val)) {
                const name = (complex[i] as TokenValueNode<TokenType.Literal>).val;
                cur.push({ ...structuredClone(userTypes.get(name)!), ...(relatives.has(name) ? { rel: name } : {}) });
            } else if (ct === 'KineticTypeChain') {
                last(cur).ktypes?.push({t:''});
                const ktypemods = new Set(lookAheadObj(<unknown>complex as { [key: string]: string }[], ['type', 'KineticTypeValue'], i).map(e => e.type));
                const typeToMod: { [ k: string ]: string } = {
                    'QuestionMark': '?',
                    'Backslash': '\\'
                };
                for (const [ k, v ] of Object.entries(typeToMod)) 
                    if (ktypemods.has(k)) 
                        last(last(cur).ktypes!)!.t += v;
                i += ktypemods.size - 1;
            } else if (ct === 'KineticTypeValue') {
                last(last(cur).ktypes!)!.t += (<{ type: string, val: string }>complex[i]).val;
                if(complex[i + 1] && complex[i + 1].type === 'Block') {
                    const kt = last(last(cur).ktypes!)!;
                    kt.p = complex[i + 1].vals;
                    if(kt.t === 'lhs') kt.args = ArgsParse(kt.p!, complex[i]); // .lhs(...) takes arguments just like <...>
                } 
            } else if (ct === 'TypeArray' || ct === 'Indexing') 
                // the lexer reads r[int] after a name as indexing
                last(cur).etypes?.push(...EKT((<{ type: string, vals: Token[] }>complex[i]).vals, curAssoc));
            else if (ct === 'CurlyBlock') {
                const vals: Token[] = (<unknown>complex[i] as TokenMultiValueNode<TokenType>).vals;
                last(cur).vfilter = 'vals' in vals[0] ? 
                    vals.map(e => ({ [TokenType.Expr]: createEXPR(0, e.vals)})) :
                    [{ [TokenType.Expr]: createEXPR(0, vals) }];
            } else if (ct === 'LeftAngleBracket') {
                if(cur.length === 0) unexpected(complex[i]); // arguments belong to the type before them
                // the matching '>': arguments can contain their own '<...>' (a procedure typed argument)
                let close = i;
                for(let d = 0; close < complex.length; close++) {
                    if(complex[close].type === 'LeftAngleBracket') d++;
                    else if(complex[close].type === 'RightAngleBracket' && --d === 0) break;
                }
                const args: Token[] = complex.slice(i + 1, close);
                if (!last(cur).args) 
                    excParse("InapplicableArguments", [attbtc(last(cur).type) ?? last(cur).type], complex[i].ln as number, (complex[i].col as number) - 1);
                last(cur).args!.push(...ArgsParse(args, complex[i]));
                i = close;
            }
            i++;
        }
        return cur;
    }

    function splitEXPR(bucket: Token[], proc = false): AST<TokenType>[][] {
        const r: AST<TokenType>[][] = [];
        for(let i = 0; i < bucket.length; i++) {
            const e: Expression | [Ternary] = createEXPR(i, bucket, proc) as Expression;
            if(e.length === 0) unexpected(bucket[i]);
            const used = consumed;
            i += used - 1;
            r.push(BPREMoDbDMAS(e));
        }

        return r;
    }

    // '[: ... :]' literal: an optional `##` label row, then one entry per line with one expression per slot
    function AssocParse(slots: Complex[], assoc: TokenMultiValueNode<TokenType.AssocBlock>): Association {
        const assocv: Token[] = assoc.vals;
        const isSep = (t?: Token): boolean => t?.type === 'LineBreak' || t?.type === 'Delimiter';
        const lineEnd = (from: number): number => {
            while(from < assocv.length && !isSep(assocv[from])) from++;
            return from;
        }
        const sig = slots.map(sl => {
            const base = sl.type.replace(/^@/, '');
            return { key: sl.type.startsWith('@'), name: base, pet: pType(base), optional: !!sl.ktypes?.some(k => k.t === 'cannil') }
        });
        const SET = sig.map(sl => (sl.key ? '@' : '') + attbtc(sl.name) + (sl.optional ? '.cannil' : '')).join(' ');
        const bad = (n: Any): never => {
            const [l, c] = posOf(n);
            return excParse("InvalidAssociationEntry", [SET, String(sig.length)], l, c - 1, /\S/);
        }

        let i = 0;
        while (isSep(assocv[i])) i++;

        // optional label row: '##' then one label per slot (keys and values, in declared order)
        const labels: string[] = [];
        if (assocv[i]?.type === 'ValueAccess' && assocv[i + 1]?.type === 'ValueAccess') {
            const hash = assocv[i + 1];
            const end = lineEnd(i + 2);
            const row = assocv.slice(i + 2, end);
            for (const tk of row) if(tk.type !== 'Literal') unexpected(tk, 'Association Label Header');
            if (assocv[end]?.type === 'Delimiter') // the label row stays on its own line
                excParse("ExpectedToken", ['LineBreak', 'Association Label Header', 'Delimiter'], assocv[end].ln!, assocv[end].col! - 1);
            if (sig.length > 0 && row.length < sig.length) {
                const lastTk = (row.at(-1) ?? hash) as TokenValueNode<TokenType.Literal>;
                excParse("ExpectedToken", ["Literal (label)", lastTk.val ?? '##', "LineBreak"], lastTk.ln!, lastTk.col! - 1);
            }
            if(sig.length > 0 && row.length > sig.length) unexpected(row[sig.length], 'Association Label Header');
            for(const tk of row as TokenValueNode<TokenType.Literal>[]) {
                if(labels.includes(tk.val)) excParse("DuplicateAssociationLabel", [tk.val], tk.ln!, tk.col! - 1);
                labels.push(tk.val);
            }
            i = end;
        }

        const entries: AST<TokenType>[][][] = [];
        const seen = new Set<string>();
        const keyAt = sig.flatMap((sl, k) => sl.key ? [k] : []);
        const dropPos = (k: string, v: unknown) => k === 'l' || k === 'c' ? undefined : v;
        while(i < assocv.length) {
            if(isSep(assocv[i])) { i++; continue; }
            const end = lineEnd(i);
            const entry = assocv.slice(i, end);
            const line: AST<TokenType>[][] = splitEXPR(entry); // one expression per slot
            if(sig.length > 0 && line.length > sig.length) bad(entry[0]);

            // left to right: a missing slot must be a trailing optional one (it is filled with lack), a gap in the middle is written lack
            for(let k = 0; k < sig.length; k++) {
                if(k >= line.length) {
                    if(!sig[k].optional) bad(entry.at(-1)!);
                    line.push([{ [TokenType.Lack]: 'lack', l: entry[0].ln, c: entry[0].col } as unknown as AST<TokenType>]);
                    continue;
                }
                const node = line[k][0] as Any;
                const kind = Object.keys(node).find(x => x !== 'l' && x !== 'c') as string;
                if((kind as string) === TokenType.Nil || (kind as string) === TokenType.Lack) {
                    if(!sig[k].optional) bad(node);
                } else {
                    const got = typeOf(node);
                    if(got !== '*' && got !== sig[k].pet) bad(node);
                }
            }

            // two entries clash only when all their keys are the same, in the same order
            const keys = keyAt.map(k => line[k]);
            const kj = JSON.stringify(keys, dropPos);
            if(keyAt.length > 0 && !kj.includes('"Call"')) { // an untyped association has no known keys
                if(seen.has(kj)) {
                    const [l, c] = posOf(keys[0][0]);
                    const text = keys.map(kn => { 
                        const n = kn[0] as Any; 
                        const p = n[Object.keys(n).find(x => x !== 'l' && x !== 'c') as string]; 
                        return typeof p === 'string' ? p : (p?.name ?? '?'); 
                    }).join(' ');
                    excParse("DuplicateAssociationKey", [text], l, c - 1, /\S/);
                }
                seen.add(kj);
            }

            entries.push(line);
            i = end;
        }

        return { labels, entries };
    }

    // for each Call node, the token index where each of its arguments starts
    const argStarts = new WeakMap<object, number[]>(); 
    const tokText = (ts: Token[]): string => ts.map(t => (t as { val?: string }).val ?? t.type).join(' ');

    // [layer] ::+ type ... :: adds members to a relative and ::= type ... :: redefines them; the layer is where they are written to
    function RelExtend(tok: TokenMultiValueNode<TokenType.RelCreate> & { ext: '+' | '=' | '!' | '-' }, prefix?: Token): AST<TokenType> {
        const [l, c] = [tok.ln as number, tok.col as number];
        if (scope > 0 || procPath.length) excParse("RelativeExtensionScope", [], l, c);

        let layer = 'glob';
        if (prefix?.type === 'Literal' && (prefix as TokenValueNode<TokenType.Literal>).val === 'source') {
            if (!isSourceFile) excParse("AttemptedSourceAltering", [], prefix.ln as number, (prefix.col as number) - 1);
            layer = 'source';
        } else if (prefix && !['Global', 'LineBreak', 'Delimiter'].includes(prefix.type)) unexpected(prefix);

        // the type: a path (num, num:int, r), then optionally its reference value as it was made
        const vals: Token[] = tok.vals.filter(t => t.type !== 'LineBreak');
        let pe = 0;
        const isName = (t?: Token) => t?.type === 'Literal' || !!t?.type.endsWith('DataType');
        if (!isName(vals[0])) excParse("ExpectedToken", ['Type', '::' + tok.ext, vals[0]?.type ?? 'nothing'], l, c);
        while (vals[pe + 1]?.type === 'ObjectAccess' && isName(vals[pe + 2])) pe += 2;
        const last = vals[pe] as TokenValueNode<TokenType.Literal>;
        const name = last.type === 'Literal' ? last.val : attbtc((last.type as string).slice(0, -8)) ?? last.type;
        if (pe > 0 && (last.type !== 'Literal' || userTypes.has(name))) EKT(vals.slice(0, pe + 1));
        if (last.type === 'Literal' && !relatives.has(name)) 
            excParse("InexistentVariable", [name], last.ln as number, (last.col as number) - 1);
        let info = relatives.get(name);
        if (!info) relatives.set(name, info = { consts: new Map(), procs: new Map(), subrels: new Map() });
        const orig = relParams.get(name) ?? (last.type !== 'Literal' ? { rtype: bttatc(name) ?? name, name: 'ref', ctype: undefined } : undefined);
        let relI = pe + 1;
        // the encapsulated types were named when it was made
        if (['Array', 'Indexing'].includes(vals[relI]?.type)) unexpected(vals[relI]); 
        if (vals[relI]?.type === 'LeftAngleBracket') {
            let d = 0, close = relI;
            for (; close < vals.length; close++) {
                if (vals[close].type === 'LeftAngleBracket') d++;
                else if (vals[close].type === 'RightAngleBracket' && --d === 0) break;
            }
            const [ref, ...more] = ArgsParse(vals.slice(relI + 1, close), vals[relI]);
            if (!ref || more.length) excParse("ExpectedToken", ['Reference value', '<', more.length ? 'several' : '>'], vals[relI].ln as number, vals[relI].col as number);
            if (!orig || ref.name !== orig.name || ref.type.type !== orig.rtype)
                excParse("RelativeExtensionSignature", [name, orig ? `${attbtc(orig.rtype) ?? orig.rtype} ${orig.name}` : 'nothing', `${attbtc(ref.type.type) ?? ref.type.type} ${ref.name}`], vals[relI].ln as number, vals[relI].col as number);
            relI = close + 1;
        }

        if (tok.ext === '-')
            return RelRemove(vals.slice(relI), info, name, layer, l, c);

        const ext: Omit<CustomRelative, "param"> = { name, parent: layer, consts: [], procs: [], subrels: [], ext: tok.ext, layer } as Omit<CustomRelative, "param">;
        const fresh: RelInfo = { consts: new Map(), procs: new Map(), subrels: new Map() };
        const reg: string[] = [];
        for(const e of (relEtypes.get(name) ?? [])) { 
            userTypes.set(e.name, { type: e.name, ktypes: [], etypes: [], args: undefined }); 
            tparams.add(e.name); 
            reg.push(e.name); 
        }
        add([]);
        scope++;
        if (orig) add({ name: orig.name, pType: pType(orig.rtype), ...typeInfo(orig.ctype) });
        try { RelMembers(vals.slice(relI), ext, fresh, orig?.name, name); }
        finally { 
            invalidate(); 
            reg.forEach(n => { userTypes.delete(n); tparams.delete(n); });
        }

        // ::+ only adds names that are new and ::= only replaces existing ones (keeping their type)
        const sig = (v: NonNullable<vtype>) => JSON.stringify([v.rt, (v.args ?? []).map(a => [a.type?.type, [...a.mods]]), v.lhs]);
        const kinds: [string, Map<string, unknown>, Map<string, unknown>][] = [['constant', fresh.consts, info.consts], ['procedure', fresh.procs, info.procs], ['sub relative', fresh.subrels, info.subrels]];
        for (const [kind, news, olds] of kinds) for(const [m, v] of news) {
            const at = [...ext.consts!, ...ext.procs!, ...ext.subrels!].find(x => x.name === m) as { l?: number, c?: number } | undefined;
            const [ml, mc] = [at?.l ?? l, at?.c ?? c];
            if (tok.ext === '+' && [info.consts, info.procs, info.subrels].some(o => o.has(m))) 
                excParse("DuplicateRelativeMember", [name, m], ml, mc);
            if (tok.ext === '=') {
                if(!olds.has(m)) excParse("MissingRelativeMember", [name, m], ml, mc);
                if(kind === 'procedure' && sig(v as NonNullable<vtype>) !== sig(olds.get(m) as NonNullable<vtype>)) excParse("MemberSignatureMismatch", [m, name], ml, mc);
                if(kind === 'constant' && v !== olds.get(m)) excParse("MemberSignatureMismatch", [m, name], ml, mc);
            }
            olds.set(m, v);
        }
        return { [TokenType.CustRel]: { ...ext, l, c } } as unknown as AST<TokenType>;
    }

    // ::- type ... :: takes members out: '# name', '_ name' and ': sub ;' (a whole sub relative) or ': sub # name ;' (just that member of it)
    type Removed = { consts: string[], procs: string[], subrels: ({ name: string } & Partial<Removed>)[] };
    function RelRemove(body: Token[], info: RelInfo, name: string, layer: string, l: number, c: number): AST<TokenType> {
        const take = (b: Token[], inf: RelInfo, path: string): Removed => {
            const out: Removed = { consts: [], procs: [], subrels: [] };
            let k = 0;
            while (k < b.length) {
                const m = b[k++];
                if (m.type === 'Delimiter') continue;
                if (m.type === 'SubRelative') {
                    const within = (m as TokenMultiValueNode<TokenType>).vals.filter(t => t.type !== 'LineBreak');
                    const rname = within[0] as TokenValueNode<TokenType.Literal> | undefined;
                    if (rname?.type !== 'Literal') excParse("ExpectedToken", ['Literal', ':', rname?.type ?? 'nothing'], m.ln as number, m.col as number);
                    const sub = inf.subrels.get(rname!.val);
                    if (!sub) excParse("InexistentRelativeMember", [path, 'sub relative', rname!.val], rname!.ln as number, (rname!.col as number) - 1);
                    if (within.length === 1) {
                        inf.subrels.delete(rname!.val);
                        out.subrels.push({ name: rname!.val });
                    } else out.subrels.push({ name: rname!.val, ...take(within.slice(1), sub!, path + ' : ' + rname!.val) });
                    continue;
                }

                if (m.type !== 'ValueAccess' && m.type !== 'ProcedureAccess') unexpected(m);
                const mname = b[k++] as TokenValueNode<TokenType.Literal> | undefined;
                if (mname?.type !== 'Literal') excParse("ExpectedToken", ['Literal', m.type, mname?.type ?? 'nothing'], m.ln as number, m.col as number);
                const [table, list, kind] = m.type === 'ValueAccess' ? [inf.consts, out.consts, 'property'] as const : [inf.procs, out.procs, 'method'] as const;
                if (!table.has(mname.val)) excParse("InexistentRelativeMember", [path, kind, mname.val], mname.ln as number, (mname.col as number) - 1);
                table.delete(mname.val);
                list.push(mname.val);
            }
            return out;
        };
        return { [TokenType.CustRel]: {
            name, parent: layer, layer, ext: '-', removed: take(body, info, name), l, c
        } } as unknown as AST<TokenType>;
    }

    // the body of a relative: '# const value? type?', '_ method value? type?' (the type may also come first) and ': sub ... ;'
    function RelMembers(body: Token[], rel: Omit<CustomRelative, "param">, info: RelInfo, self?: string, root = rel.name, preOnly = false): void {
        relCtx.push([info, root]);
        const pre = new Set<string>();
        try { 
            RelMembersIn(body, rel, info, self, root, 1, pre); 
            if(!preOnly) RelMembersIn(body, rel, info, self, root, 2, pre);
        } finally { relCtx.pop(); }
    } function RelMembersIn(body: Token[], rel: Omit<CustomRelative, "param">, info: RelInfo, self?: string, root: string, pass: 1 | 2, pre: Set<string>): void {
        const taken = (n: string) => (info.consts.has(n) || info.procs.has(n) || info.subrels.has(n)) && (pass === 1 || !pre.has(n));
        const markers = ['ValueAccess', 'ProcedureAccess', 'SubRelative'];
        const isVal = (t: Token) => ['Block', 'EscapedBlock', 'Number', 'String', 'Character', 'Boolean', 'Nil', 'Lack', 'AssociationBlock', 'Array'].includes(t.type)
                                    || (t.type === 'Literal' && !userTypes.has((t as TokenValueNode<TokenType.Literal>).val));
        let k = 0;
        while (k < body.length) {
            if (body[k].type === 'Delimiter') { k++; continue; }
            const marker = body[k++];
            if (!markers.includes(marker.type)) unexpected(marker);

            if (marker.type === 'SubRelative') {
                const within = (marker as TokenMultiValueNode<TokenType>).vals.filter(t => t.type !== 'LineBreak');
                const sub: Omit<CustomRelative, "param"> = { name: '', parent: '', consts: [], procs: [], subrels: [] };
                const first = within[0];
                if(first?.type !== 'Literal') 
                    excParse("ExpectedToken", ['Literal', ':', first?.type ?? 'nothing'], marker.ln as number, marker.col as number);
                sub.name = (first as TokenValueNode<TokenType.Literal>).val;
                if(taken(sub.name)) excParse("DuplicateVarName", [sub.name], first.ln as number, (first.col as number) - 1);
                const subBody = within.slice(1);
                let subInfo: RelInfo = { consts: new Map(), procs: new Map(), subrels: new Map() };
                if(subBody.length === 1 && subBody[0].type === 'Literal') { // ': C c ;' is a copy of the sub relative c (the nearest one contextually)
                    const from = (subBody[0] as TokenValueNode<TokenType.Literal>).val;
                    const found = [...relCtx].reverse().map(([i]) => i.subrels.get(from)).find(Boolean) ?? 
                                    avail().filter(e => e?.name === from).at(-1)?.lit?.info;;
                    if(!found) excParse("InexistentRelativeMember", [root, 'sub relative', from], subBody[0].ln as number, (subBody[0].col as number) - 1);
                    subInfo = cloneInfo(found);
                    (sub as { splice?: string }).splice = from;
                } else {
                    add([]);
                    scope++;
                    try { RelMembers(subBody, sub, subInfo, self, root, pass === 1); }
                    finally { invalidate(); }
                }
                info.subrels.set(sub.name, subInfo);
                if (pass === 1) pre.add(sub.name);
                else rel.subrels?.push(sub);
                continue;
            }

            const nameTok = body[k++] as TokenValueNode<TokenType.Literal> | undefined;
            if(nameTok?.type !== 'Literal') 
                excParse("ExpectedToken", ['Literal', marker.type, nameTok?.type ?? 'nothing'], marker.ln as number, marker.col as number);
            if(nameTok.ln === marker.ln && nameTok.col === (marker.col as number) + 1) 
                excParse("ExpectedToken", ['Space', marker.type, nameTok.type], marker.ln as number, marker.col as number);

            let end = k;
            // a marker starts a member only as the first token of its line: _p and x # y inside a value are not members
            while (end < body.length && body[end].type !== 'Delimiter' && !(markers.includes(body[end].type) && body[end - 1].ln !== body[end].ln)) end++;
            const isProcMember = marker.type === 'ProcedureAccess';
            const [name, l, c] = [nameTok.val, nameTok.ln as number, nameTok.col as number];
            if(taken(name)) excParse("DuplicateVarName", [name], l, c - 1);

            // the member's tokens: value and then a complex type, in that order
            const rest = body.slice(k, end);
            k = end;
            const node: relbase<Omit<Assign, "val">> = { name, args: [] };
            const isType = (t: Token) => t.type.endsWith('DataType') || (t.type === 'Literal' && userTypes.has((t as TokenValueNode<TokenType.Literal>).val));
            let ts = -1, ad = 0;
            rest.forEach((t, n) => {
                if (t.type === 'LeftAngleBracket') ad++; 
                else if (t.type === 'RightAngleBracket') ad--; 
                else if (ad === 0 && isType(t)) ts = n;
            });
            let te = ts + 1; // end of type
            while (ts >= 2 && rest[ts - 1].type === 'ObjectAccess' && isType(rest[ts - 2])) ts -= 2;
            if(ts >= 0) for(ad = 0; te < rest.length; te++) {
                const t = rest[te].type;
                if(t === 'LeftAngleBracket') ad++;
                else if(t === 'RightAngleBracket') { if(ad === 0) break; ad--; }
                else if(ad === 0 && !['TypeArray', 'Indexing', 'KineticTypeChain', 'KineticTypeValue', 'QuestionMark', 'Backslash', 'CurlyBlock'].includes(t)
                        && !(t === 'Block' && rest[te - 1]?.type === 'KineticTypeValue')) break;
            }
            if(ts >= 0 && te < rest.length && rest[te].type === 'RightAngleBracket') te++;
            const typeToks = ts >= 0 ? rest.slice(ts, te) : [];
            const valToks = ts >= 0 ? [...rest.slice(0, ts), ...rest.slice(te)] : rest;
            if(ts > 0 && te < rest.length) unexpected(rest[te]); // the value is on one side of the type
            const types = typeToks.length ? EKT(typeToks) : [];

            if(types.length > 1) excParse("MultiTypedVariable", [], l, c);
            const ctype = types[0];
            if(!valToks.length && !ctype) excParse("RequiredType", [name], l, c - 1);
            if(!valToks.length && !isProcMember && !self) excParse("ValuelessFtypeMember", [name], l, c - 1); // only an rtype has instances to fill it in
            if(ctype) node.dtype = { ctype: { m: ctype, l, c } };
            const isProcType = ['Procedure', 'Algorithm', 'Function', 'Anonymous'].includes(ctype?.type);
            node.args = ctype?.args ?? [];
            if(isProcMember && ctype && !isProcType) excParse("IncompatibleType", [pType(ctype.type), 'Procedure'], l, c - 1);
            if(!isProcMember && isProcType) excParse("IncompatibleType", [pType(ctype.type), 'a constant'], l, c - 1);

            if (isProcMember && valToks.length === 1 && ctype && ((valToks[0].type === 'CurlyBlock') !== (ctype.type === 'Anonymous')) && ctype.type !== 'Procedure')
                excParse("AnonMismatch", [], valToks[0].ln as number, (valToks[0].col as number) - 1);
            // a method written as {...} takes as many arguments as its body has '$'s
            const anonSig = isProcMember && valToks.length === 1 && valToks[0].type === 'CurlyBlock' && (!ctype || ctype.type === 'Anonymous') 
                ? (() => {
                    const a = scanAnon((valToks[0] as TokenMultiValueNode<TokenType>).vals);
                    return { rhs: [a.max, a.max] as [number, number], args: Array.from({ length: a.max }, (_, q) => ({
                        type: { type: 'Ambiguous', ktypes: [], etypes: [], args: undefined },
                        mods: new Set<string>(a.byref.has(q + 1) ? ['Asterisk'] : []), name: '$' + (q + 1)
                    } as unknown as arg)) };
                })() : undefined;
            // a method with a declared type is known before its body, so the body can call it (recursion)
            const regMethod = (): void => {
                add({ name, pType: 'Procedure', ...(ctype && isProcType ? procsig(ctype) : { rhs: [0, 0] as [number, number] }), ...(anonSig ?? {}),
                    ...(self ? { self } : {}) } as NonNullable<vtype>);
                const ref = userTypes.get(root);
                info.procs.set(name, { name, pType: 'Procedure', 
                    ...(ctype && isProcType ? procsig(ctype) : { rhs: [0, 0] as [number, number], lhs: 1 }), ...(anonSig ?? {}),
                    ...(ref ? { lhs: 1, lhsArgs: [{ type: ref, mods: new Set<string>(), name: 'ref' } as unknown as arg] } : {}) });
            };
            const early = isProcMember && (!!ctype && isProcType || !!anonSig);
            if (pass === 1) {
                pre.add(name);
                if (isProcMember) regMethod();
                else {
                    const pt = ctype ? pType(ctype.type) : '*';
                    add({ name, pType: pt, ...typeInfo(ctype) });
                    info.consts.set(name, pt);
                    if(ctype && tparams.has(ctype.type))
                        (info.tprops ??= new Map()).set(name, ctype.type);
                }
                continue;
            }
            if (early) regMethod();

            const valTok = valToks.length === 1 ? valToks[0] : undefined;
            if (valToks.length) {
                if (!valTok) node.value = foldExpression(valToks, valToks[0]);
                else if (isProcType || (isProcMember && ['Block', 'CurlyBlock'].includes(valTok.type))) {
                    // a method body sees its arguments (and the relative's reference value)
                    add([]);
                    scope++;
                    for(const a of ctype?.args ?? node.args ?? [])
                        add({ name: a.name, pType: pType(a.type.type), ...(pType(a.type.type) === 'Procedure' ? procsig(a.type) : typeInfo(a.type)) });
                    pendingRT = ctype && isProcType ? retSigOf(procsig(ctype)) : undefined;
                    selfCalls.push({ name, recur: !!ctype?.ktypes?.some(k => k.t === 'recur') });
                    try { node.value = Parser([valTok], true); } 
                    finally { pendingRT = undefined; selfCalls.pop(); invalidate(); }
                } else if (valTok.type === 'EscapedBlock') node.value = foldExpression((valTok as TokenMultiValueNode<TokenType>).vals, valTok);
                else if (valTok.type === 'AssociationBlock') {
                    node.value = [{ [TokenType.Association]: { 
                        ...AssocParse(ctype?.type === 'Association' ? ctype.etypes ?? [] : [], valTok as TokenMultiValueNode<TokenType.AssocBlock>), 
                        l: valTok.ln as number, c: valTok.col as number } 
                    }] as unknown as AST<TokenType>[];
                } else node.value = Parser([valTok], true);

                // the value must fit the declared type
                const got = node.value?.length === 1 ? node.value[0] : undefined;
                if(ctype && got && !isProcType) {
                    const want = pType(ctype.type);
                    if(!(Object.keys(got)[0] === 'Procedure' && want !== 'Procedure') && !assignable(want, typeOf(got), ctype.ktypes?.some(x => x.t === 'cannil')))
                        excParse("IncompatibleType", [typeOf(got), want], ...posOf(got).map((v, n) => n ? v - 1 : v) as [number, number]);
                    checkElems(ctype, got);
                }
            }
            
            if (isProcMember) {
                // a method is a procedure whose left-hand argument is the relative's reference value
                if (!early) regMethod();
            } else {
                add({ name, pType: ctype ? pType(ctype.type) : node.value?.length === 1 ? typeOf(node.value[0]) : '*', ...typeInfo(ctype) });
                info.consts.set(name, ctype ? pType(ctype.type) : node.value?.length === 1 ? typeOf(node.value[0]) : '*');
                if(ctype && tparams.has(ctype.type)) (info.tprops ??= new Map()).set(name, ctype.type);
            }
            (isProcMember ? rel.procs : rel.consts)?.push(node as never);
        }
    }

    function checkRet(ret: AST<TokenType>[], l: number, c: number): void {
        const s = retRT.at(-1);
        if (!s) excParse("ReturnOutsideProcedure", [], l, c);
        if (s?.anon) return;
        if (s?.fn) {
            if (ret.length) excParse("ReturnInFunction", [], l, c);
            return;
        }
        const nil = !!s?.rtc?.ktypes?.some(k => k.t === 'cannil');
        if (!ret.length) {
            if (s!.rt !== '*' && !nil) excParse("MissingReturnValue", [s!.rt ?? '*'], l, c);
            return;
        }
        const got = ret.length === 1 ? ret[0] : undefined;
        if (got && s?.rt !== undefined && s.rt !== '*' && !s?.rtn && 
        !(Object.keys(got)[0] === 'Procedure' && s.rt !== 'Procedure') && !assignable(s.rt, typeOf(got), nil))
            excParse("IncompatibleType", [typeOf(got), s!.rt], ...posOf(got).map((v, n) => n ? v - 1 : v) as [number, number]);
        if (got) checkElems(s?.rtc, got);
        // alg[E]: only a value that is itself an E can be returned (a concrete value would force E to be that type)
        if (got && s?.rtn && !['*', 'Nil', 'Lack'].includes(typeOf(got)) && !(Object.keys(got)[0] === 'Procedure'))
            excParse("IncompatibleType", [typeOf(got), s.rtn], ...posOf(got).map((v, n) => n ? v - 1 : v) as [number, number]);
    }

    // an association literal that was parsed without slot types gets its entries checked against the type it is passed or returned as
    function typeAssoc(node: AST<TokenType>, want?: Complex, name = 'association'): AST<TokenType> {
        const raw = rawAssoc.get(node);
        if (!raw || want?.type !== 'Association') return node;
        const slots = want.etypes ?? [];
        if (!slots.some(sl => sl.type.startsWith('@')) && !hasLabels(raw as TokenMultiValueNode<TokenType.AssocBlock>))
            excParse("InaccessibleAssociation", [name], raw.ln as number, (raw.col as number) - 1);

        return { [TokenType.Association]: {
            ...AssocParse(slots, raw as TokenMultiValueNode<TokenType.AssocBlock>),
            l: raw.ln as number, c: raw.col as number
        } } as unknown as AST<TokenType>;
    }

    // 'left' is the left-hand argument of an lhs call (l1 _p r1 r2)
    function callAt(tokens: Token[], start: number, left?: AST<TokenType>[], methods?: NonNullable<vtype>[], rel?: string): [AST<TokenType.Call>, number] {
        const nameAt = callHead(tokens, start);
        const pname = tokens[nameAt] as TokenValueNode<TokenType.Literal>;
        const [pv, pl, pc] = [pname.val, pname.ln as number, pname.col as number];
        const v = methods?.[0] ?? vcheck(pv, pl, pc);
        if(v?.pType !== 'Procedure') 
            excParse("IncompatibleType", [v?.pType ?? '*', 'Procedure'], pl, pc - 1);
        
        // every declaration of the name (more than one with .ovld) that takes this many left-hand arguments
        // a declaration shadows the earlier ones, unless those are .ovld overloads of it

        const same = methods ?? (avail().filter(x => x?.name === pv && x.pType === 'Procedure') as NonNullable<vtype>[]);
        if(!methods && same.length === 0 && v) same.push(...hoistFind!(pv));
        const chain = same.map(x => x.ovld).lastIndexOf(true);
        const recv = (left?.[0] as Any)?.Literal?.name;
        const eb = recv ? avail().find(x => x?.name === recv)?.ebind : undefined;
        const want = (p?: arg) => p ? eb?.[p.type?.type] ?? pType(p.type?.type) : '*';
        const all = chain >= 0 ? same.slice(chain) : same.slice(-1);
        const pool = all.filter(x => (x.lhs ?? 0) === (left ? 1 : 0));
        if(pool.length === 0) 
            excParse("ExpectedToken", 
                    [left ? 'Procedure without left argument' : 'Left argument', pv, left ? 'left argument' : 'nothing'], 
                    pl, pc - 1);

        const mn = Math.min(...pool.map(x => x.rhs?.[0] ?? 0));
        const mx = Math.max(...pool.map(x => x.rhs?.[1] ?? 0));
        const right: AST<TokenType>[][] = [];
        const starts: number[] = [];
        let i = nameAt + 1;
        while (right.length < mx) {
            const unaryArg = pool.every(x => !!(x.args ?? [])[Math.min(right.length, (x.args?.length ?? 1) - 1)]?.mods.has(TokenType.Unary));
            const e = createEXPR(i, tokens, unaryArg) as Expression;
            const used = consumed;
            if(e.length === 0) break;
            starts.push(i);
            right.push(BPREMoDbDMAS(e));
            // a nested call that could have taken one argument fewer, while this call could still take that argument, has two valid readings
            const inner = e[0] as unknown as { Call?: { name: string, l: number, c: number } };
            const iStarts = inner?.Call ? argStarts.get(inner) : undefined;
            if(iStarts && right.length < mx) {
                const imin = avail().filter(x => x?.name === inner.Call!.name).at(-1)?.rhs?.[0] ?? 0;
                const k = iStarts.length;
                if(k >= 1 && k - 1 >= imin) {
                    const iname = inner.Call!.name;
                    const rest = tokText(tokens.slice(i + used));
                    const readA = `_${pv} ... \\(_${iname} ${tokText(tokens.slice(iStarts[0], i + used))}) ${rest}`.trim();
                    const readB = `_${pv} ... \\(_${iname}${k > 1 ? ' ' + tokText(tokens.slice(iStarts[0], iStarts[k - 1])) : ''}) ${tokText(tokens.slice(iStarts[k - 1], i + used))} ${rest}`.trim();
                    excParse("AmbiguousExpression", [readA, readB], inner.Call!.l, inner.Call!.c - 1);
                }
            }
            i += used;
        }
        if (right.length < mn)
            excParse("ExpectedToken", ['Argument', pv, tokens[i]?.type ?? 'end of line'], pl, pc - 1);

        // which overload is meant: it takes this many arguments, of these types
        let chosen = pool[0];
        if (pool.length > 1) {
            const got = right.map(a => typeOf(a[0]));
            const compat = (x: NonNullable<vtype>) => {
                const [a, b] = x.rhs ?? [0, 0];
                return right.length >= a && right.length <= b && got.every((g, k) => {
                    const p = (x.args ?? [])[Math.min(k, x.args?.length ?? 1) - 1];
                    return !p || assignable(want(p), g, canNil(p));
                });
            };
            const fit = pool.filter(compat);
            const show = (x: NonNullable<vtype>) => `_${pv} ${(x.args ?? []).map(a => attbtc(a.type?.type) ?? a.type?.type).join(' ')}`.trim();
            if(fit.length === 0) excParse("IncompatibleType", [`_${pv} ${got.join(' ')}`.trim(), `an overload of '${pv}'`], pl, pc - 1);
            if(fit.length > 1) excParse("AmbiguousExpression", [show(fit[0]), show(fit[1])], pl, pc - 1);
            chosen = fit[0];
        }

        const me = selfCalls.at(-1);
        if (me && me.name === pv && !me.recur && !left)
            excParse("RecursiveWithoutRecur", [pv], pl, pc - 1);
        const mismatch = (got: AST<TokenType>[], p?: arg) => {
            const lit = (got[0] as Any)?.Literal; // a procedure passed as a value (not called) is a Procedure whatever it returns
            const [t, w] = [lit?.pType === 'Procedure' ? 'Procedure' : typeOf(got[0]), want(p)];
            if(p && !assignable(w, t, canNil(p))) 
                excParse("IncompatibleType", [t, w], ...posOf(got[0]).map((v, k) => k ? v - 1 : v) as [number, number]);
            if(p && got.length === 1) checkElems(p.type, got[0]);
        }
        if(left) mismatch(left, chosen.lhsArgs?.[0]);
        right.forEach((a, k) => {
            const p = (chosen.args ?? [])[Math.min(k, (chosen.args?.length ?? 1) - 1)];
            if(a.length === 1) a[0] = typeAssoc(a[0], p?.type, p?.name);
            mismatch(a, p);
            // '*' passes the variable itself: the argument can only be a plain variable (not a value, an expression, a call or a member)
            if(p?.mods.has('Asterisk')) {
                const lit = a.length === 1 ? (a[0] as Any).Literal : undefined;
                if(!lit || lit.ctx || lit.pType === 'Relative' || !avail().some(x => x?.name === lit.name)) 
                    excParse("NonVarRefArgument", [p.name], ...posOf(a[0]).map((v, n) => n ? v - 1 : v) as [number, number]);
            }
        });

        const call = { [TokenType.Call]: {
            name: pv,
            left: left ? [left] : chosen.self ? [[{ Literal: { ...vcheck(chosen.self, pl, pc) }, l: pl, c: pc } as unknown as AST<TokenType>]] : [], 
            // ^^ a method named bare inside its relative is called on the reference value
            right,
            ...(rel ? { rel } : {}), // relative of origin
            ...(pool.length > 1 ? { overload: all.indexOf(chosen) } : {}),
            ...(chosen.rt !== undefined ? { rt: (chosen.rtn && eb?.[chosen.rtn]) || chosen.rt } : {}), // absent for fnc: it returns nothing
            l: pl,
            c: pc
        } } as unknown as AST<TokenType.Call>;

        argStarts.set(call, starts);
        return [call, i];
    }

    function procConv(token: TokenValueNode<TokenType.Literal>, arr: Token[], pos: number, alter?: boolean): AST<TokenType.Call> {
        const v = vcheck(token.val, token.ln as number, token.col as number, false, (token as Any).glob);
        // console.log(v, 'pc')
        // a plain procedure name is a value; only '_name' calls it
        const value = {
            [TokenType.Literal]: v,
            l: token.ln as number,
            c: token.col as number
        } as unknown as AST<TokenType.Call>;
        if(alter) output.push(value as unknown as AST<TokenType>);
        return value;
    }

    function BPREMoDbDMAS(exprOT: Expression | [Ternary]): AST<TokenType>[] {
        const expr = exprOT as Expression;

        // \( ... ) groups are sub expressions
        const copy: Any[] = (expr as Any[]).map(e => {
            if(e?.type !== 'EscapedBlock') return e;

            // inside an escaped block ':' is relative access again
            const folded = inTBranch(false, () => {
                const inner = createEXPR(0, e.vals) as Expression;
                const used = consumed;
                if(used < e.vals.length) unexpected(e.vals[used]);
                return BPREMoDbDMAS(inner);
            });
            return folded.length === 1 ? folded[0] : unexpected(e);
        });

        for(let i = 0; i < copy.length; i++) {
            const c = copy[i];
            if(c?.type !== 'Indexing') continue;
            if(i === 0) unexpected(c);
            copy.splice(i - 1, 2, { Indexing: {
                arr: [operand(copy[i - 1], false)],
                vals: inTBranch(false, () => Parser(createEXPR(0, c.vals) as Token[])),
                l: c.ln, c: c.col
            } });
            i--;
        }

        // operators, highest precedence first
        for(const level of LEVELS) {
            for(let i = 0; i < copy.length; i++) {
                const c = copy[i];
                const spec = typeof c?.type === 'string' && level.includes(c.type) ? OPS[c.type] : undefined;
                if(!spec) continue;
                if(i === 0 || i === copy.length - 1) unexpected(c);

                const access = spec.kind === 'access';
                const pl = operand(copy[i - 1], access, true);
                const pr = operand(copy[i + 1], access);
                const [lt, rt] = [typeOf(pl), typeOf(pr)];
                let result = resolveType(spec, lt, rt);
                const subr = access ? subInfos.get(pl) : undefined;
                const litv = access && pl?.Literal && !pl.Literal.rel && !pl.Literal.ctx ? avail().find(x => x?.name === pl.Literal.name)?.lit : undefined; // a rel variable: what its literal has
                const relInfo = subr?.[0] ?? (access && pl?.Literal?.rel ? infoOf(pl.Literal.name, pl.Literal.rel) : litv?.info);
                if(relInfo && pr?.Literal) { // 'r # a', 'r _ m', 'r : sub' must name something the relative has
                    const [table, what] = spec.key === 'ValAcc' ? [relInfo.consts, 'property'] : spec.key === 'ProcAcc' ? [relInfo.procs, 'method'] : [relInfo.subrels, 'sub relative'];
                    if(!table.has(pr.Literal.name) && !(spec.key === 'ValAcc' && relInfo.procs.has(pr.Literal.name))) 
                        excParse("InexistentRelativeMember", [subr?.[1] ?? pl.Literal.rel ?? pl.Literal.name, what, pr.Literal.name], ...posOf(pr).map((v: number, n: number) => n ? v - 1 : v) as [number, number]);
                    if(spec.key === 'ValAcc') result = relInfo.consts.get(pr.Literal.name) ?? 'Procedure';
                    else if (spec.key === 'ProcAcc') result = (relInfo.procs.get(pr.Literal.name) as { rt?: string }).rt ?? '*';
                    const eb = pl?.Literal ? avail().find(x => x?.name === pl.Literal.name)?.ebind : undefined;
                    const tn = spec.key === 'ValAcc' ? relInfo.tprops?.get(pr.Literal.name) : 
                        spec.key === 'ProcAcc' ? relInfo.procs.get(pr.Literal.name)?.rtn : undefined;
                    if(eb && tn && tn in eb) result = eb[tn];
                }
                if(result === undefined) {
                    // blame the left operand when nothing is defined for it, otherwise the right one
                    const ruleRow = (TEXPRS as Record<string, Record<string, unknown>>)[spec.key]?.[lt];
                    const [l, cl] = posOf(ruleRow || (TEXPRS as Record<string, Record<string, unknown>>)[spec.key]?.['*'] ? pr : pl);
                    excParse("InvalidExpression", [lt, spec.verb, rt], l, cl - 1, /\S/);
                }
                if(spec.kind === 'query') {
                    // [a b] is a list of keys (one per key slot, 'lack' skips a slot); anything else is a single key
                    const keys = pr?.Array ? pr.Array.values : [[pr]];
                    const slots = pl?.Literal?.keys;
                    if(slots !== undefined && keys.length > slots)
                        excParse("AssociationKeySurplus", [pl.Literal.name, String(slots), String(keys.length)], c.ln, c.col - 1);
                    copy[i] = { [spec.node]: { [spec.l]: pl, [spec.r]: keys, l: c.ln, c: c.col, rt: result } };
                    copy.splice(i + 1, 1);
                    copy.splice(i - 1, 1);
                    i--;
                    continue;
                }
                const extra = access ? { type: spec.acc } : spec.kind === 'arith' ? {} : { operator: c.type };
                copy[i] = { [spec.node]: { ...extra, [spec.l]: pl, [spec.r]: pr, l: c.ln, c: c.col, rt: result } };
                if (access && spec.key === 'ObjAcc' && relInfo && pr?.Literal && relInfo.subrels.has(pr.Literal.name))
                    subInfos.set(copy[i], [relInfo.subrels.get(pr.Literal.name)!, (subr?.[1] ?? pl.Literal.rel) + ' : ' + pr.Literal.name]);
                copy.splice(i + 1, 1);
                copy.splice(i - 1, 1);
                i--;
            }
        }

        if(copy.length > 1) unexpected(copy[1]);
        return <unknown>copy.map(e => typeof e?.type === 'string' ? operand(e, false) : e) as AST<TokenType>[];
    }

    function foldExpression(toks: Token[], at: Token): AST<TokenType>[] {
        const e = createEXPR(0, toks) as Expression;
        const used = consumed;
        if (e.length === 0) unexpected(toks[0] ?? at);
        if(used < toks.length) unexpected(toks[used]);
        return BPREMoDbDMAS(e);
    }

    function loopHead(kw: Token): [Token[], Token[]] {
        const lmt: string[] = lexer.map(e => e.type);
        const end: number = lexerPos + lookAheadReg(lmt, /^(?!Block$)/, lexerPos).length;
        const blockTok = lexer[end] as { type: 'Block', vals: Token[] } | undefined;
        if(blockTok?.type !== 'Block')
            excParse("ExpectedToken", ['Block', kw.type, blockTok?.type ?? 'end of file'], kw.ln as number, kw.col as number);
        const head = lexer.slice(lexerPos, end);
        lexerPos = end + 1;
        return [head, blockTok.vals];
    }

    // runs f in a new scope holding the given variables (the loop variables)
    function inLoopScope<T>(vars: vtype[], f: () => T): T {
        add([]);
        scope++;
        vars.forEach(v => add(v));
        const r = f();
        invalidate();
        return r;
    }

    function newName(tk: Token): string {
        if(tk.type !== 'Literal') unexpected(tk, 'loop variable name');
        const n = (tk as TokenValueNode<TokenType.Literal>).val;
        if(exists(n)) excParse("DuplicateVarName", [n], tk.ln as number, (tk.col as number) - 1);
        return n;
    }

    // a relative literal: its members, with what the relative it is for ('ctx') has in scope as if the literal was written inside its creation
    function RelLiteral(tok: TokenMultiValueNode<TokenType.SubRel>, ctx?: string): AST<TokenType> {
        const vals = tok.vals.filter(t => t.type !== 'LineBreak');
        const node: Omit<CustomRelative, "param"> = { name: '', parent: '', consts: [], procs: [], subrels: [] };
        const info: RelInfo = { consts: new Map(), procs: new Map(), subrels: new Map() };
        const top = ctx ? relatives.get(ctx) : undefined;
        const rp = ctx ? relParams.get(ctx) : undefined;
        const reg: string[] = [];
        for (const e of (ctx ? relEtypes.get(ctx) ?? [] : [])) { 
            userTypes.set(e.name, { type: e.name, ktypes: [], etypes: [], args: undefined }); 
            tparams.add(e.name); 
            reg.push(e.name); 
        }
        add([]);
        scope++;
        try {
            if (rp) add({ name: rp.name, pType: pType(rp.rtype), ...typeInfo(rp.ctype) });
            if (top) {
                for (const [n, t] of top.consts) 
                    add({ name: n, pType: t });
                for (const [, pr] of top.procs) 
                    add(pr);
            }
            RelMembers(vals, node, info, rp?.name, ctx ?? '(rel)');
        } finally {
            invalidate();
            reg.forEach(n => { userTypes.delete(n); tparams.delete(n); });
        }
        const out = { consts: node.consts, procs: node.procs, subrels: node.subrels, 
                    ...(ctx ? { ctx } : {}), rt: 'Relative', l: tok.ln as number, c: tok.col as number };
        litInfo.set(out, { info, ...(ctx ? { ctx } : {}) });
        return { RelLiteral: out } as unknown as AST<TokenType>;
    }

    // 'n : sub = : ... ;', 'n : sub += : ... ;' and 'n : sub -= : ... ;' on a line of its own: where the operator starts, and which one it is
    function subAssign(pos: number): [number, '=' | '+=' | '-='] | undefined {
        if (!['LineBreak', 'Delimiter', undefined].includes(lexer[pos - 2]?.type as string | undefined)) return;
        let k = pos;
        while (lexer[k]?.type === 'ObjectAccess' && lexer[k + 1]?.type === 'Literal') k += 2;
        if (k === pos || !avail().find(e => e?.name === (lexer[pos - 1] as TokenValueNode<TokenType.Literal>).val)?.rel) return;
        const [a, b] = [lexer[k], lexer[k + 1]];
        if (a?.type === 'AssignmentOperator' && b?.type !== 'AssignmentOperator') return [k, '='];
        if ((a?.type === 'Plus' || a?.type === 'Hyphen') && b?.type === 'AssignmentOperator' && a.ln === b.ln && (a.col as number) + 1 === b.col)
            return [k, a.type === 'Plus' ? '+=' : '-='];
    }

    // a variable can replace, add to or take from one of its sub relatives; the literal is written as if inside the relative's creation
    function subAssignMain(root: TokenValueNode<TokenType.Literal>, at: [number, '=' | '+=' | '-=']): AST<TokenType> {
        const [k, op] = at;
        const rhsAt = op === '=' ? k + 1 : k + 2;
        const eq = lexer[rhsAt - 1];
        const vt = vcheck(root.val, root.ln as number, root.col as number)!;
        const own = scope === 0 && procPath.length === 0; // only an override at the top changes what the variable is
        if (own && !varInfo.has(vt)) varInfo.set(vt, cloneInfo(relatives.get(vt.rel!)!));
        const top = infoOf(root.val, vt.rel!)!;
        let parent = top;
        const path = [vt.rel!];
        const names: TokenValueNode<TokenType.Literal>[] = [];
        for (let j = lexerPos; j < k; j += 2) 
            names.push(lexer[j + 1] as TokenValueNode<TokenType.Literal>);
        for (const n of names) {
            const next = parent.subrels.get(n.val);
            if (!next) excParse("InexistentRelativeMember", [path.join(' : '), 'sub relative', n.val], n.ln as number, (n.col as number) - 1);
            if (n !== names.at(-1)) { parent = next!; path.push(n.val); }
        }
        const last = names.at(-1)!;
        const cur = parent.subrels.get(last.val)!;
        const rhs = lexer[rhsAt] as TokenMultiValueNode<TokenType.SubRel> | undefined;
        const rv = (rhs?.type as string | undefined) === 'Literal' && op !== '-=' ? 
                    avail().filter(e => e?.name === (rhs as unknown as TokenValueNode<TokenType.Literal>).val).at(-1) : 
                    undefined;
        if (rv?.lit?.ctx && rv.lit.ctx !== vt.rel) 
            excParse("ContextMismatch", [rv.name, rv.lit.ctx, vt.rel!], rhs!.ln as number, (rhs!.col as number) - 1);
        if (!rv?.lit && rhs?.type !== 'SubRelative') 
            excParse("ExpectedToken", ['Relative literal', eq.type, rhs?.type ?? 'nothing'], eq.ln as number, (eq.col as number) - 1);
        const after = lexer[rhsAt + 1];
        if (after && !['LineBreak', 'Delimiter'].includes(after.type)) unexpected(after);
        const vals = rv?.lit ? [] : rhs!.vals.filter(t => t.type !== 'LineBreak');
        const full = path.concat(last.val).join(' : ');
        let val: unknown;
        if (op === '-=')
            val = (RelRemove(vals, own ? cur : cloneInfo(cur), full, 'glob', eq.ln as number, eq.col as number) as 
                    unknown as { [k: string]: { removed: unknown } })[TokenType.CustRel].removed;
        else {
            const node: Omit<CustomRelative, "param"> = { name: last.val, parent: '', consts: [], procs: [], subrels: [] };
            const fresh: RelInfo = { consts: new Map(), procs: new Map(), subrels: new Map() };
            const rp = relParams.get(vt.rel!);
            const reg: string[] = [];
            for (const e of (relEtypes.get(vt.rel!) ?? [])) { 
                userTypes.set(e.name, { type: e.name, ktypes: [], etypes: [], args: undefined }); 
                tparams.add(e.name); 
                reg.push(e.name); 
            }
            add([]);
            scope++;
            try {
                if (rp) add({ name: rp.name, pType: pType(rp.rtype), ...typeInfo(rp.ctype) });
                for (const [n, t] of top.consts) add({ name: n, pType: t });
                for (const [, pr] of top.procs) add(pr);
                if (rv?.lit) { 
                    const cp = cloneInfo(rv.lit.info); 
                    [fresh.consts, fresh.procs, fresh.subrels] = [cp.consts, cp.procs, cp.subrels]; 
                    (node as { splice?: string }).splice = rv.name; 
                } else RelMembers(vals, node, fresh, rp?.name, vt.rel!);
            } finally {
                invalidate();
                reg.forEach(n => {
                    userTypes.delete(n);
                    tparams.delete(n);
                });
            }
            if (op === '+=') for (const [kind, news, olds] of 
                [['', fresh.consts, cur.consts], ['', fresh.procs, cur.procs], ['', fresh.subrels, cur.subrels]] as 
                [string, Map<string, unknown>, Map<string, unknown>][])
                for (const m of news.keys()) if([cur.consts, cur.procs, cur.subrels].some(o => o.has(m))) {
                    const at = [...node.consts!, ...node.procs!, node.subrels!].find(x => x.name === m) as { l?: number, c?: number } | undefined;
                    excParse("DuplicateRelativeMember", [full, m], at?.l ?? (eq.ln as number), at?.c ?? (eq.col as number));
                } 
            else if (kind === 'x') olds.set(m, news.get(m));
            
            if (own) {
                if (op === '=') parent.subrels.set(last.val, fresh);
                else { 
                    fresh.consts.forEach((v, n) => cur.consts.set(n, v)); 
                    fresh.procs.forEach((v, n) => cur.procs.set(n, v)); 
                    fresh.subrels.forEach((v, n) => cur.subrels.set(n, v)); 
                }
            }
            val = node;
        }
        lexerPos = rhsAt + 1;
        return { SubAssign: {
            name: { n: root.val, l: root.ln as number, c: root.col as number },
            rel: vt.rel,
            path: path.slice(1).concat(last.val),
            op, val, l: eq.ln as number, c: eq.col as number
        } } as unknown as AST<TokenType>;
    }

    // 'v # x = ...', 'v _ m = (...)', 'v : s = : ... ;'
    function memberAssign(pos: number): number {
        if (!['LineBreak', 'Delimiter', undefined].includes(lexer[pos - 2]?.type as string | undefined)) return -1;
        let k = pos;
        while (lexer[k]?.type === 'ObjectAccess' && lexer[k + 1]?.type === 'Literal') k += 2;
        return ['ValueAccess', 'ProcedureAccess'].includes(lexer[k]?.type) && lexer[k + 1]?.type === 'Literal' 
            && lexer[k + 2]?.type === 'AssignmentOperator' && lexer[k + 3]?.type !== 'AssignmentOperator' ? k : -1;
    } function memberAssignMain(root: TokenValueNode<TokenType.Literal>): AST<TokenType> {
        const k = memberAssign(lexerPos);
        const [marker, mem, eq] = [lexer[k], lexer[k + 1] as TokenValueNode<TokenType.Literal>, lexer[k + 2]];
        const v = vcheck(root.val, root.ln as number, root.col as number);
        if (!v?.rel) excParse("NonRelativeVariable", [root.val], root.ln as number, (root.col as number) - 1);
        let info = infoOf(root.val, v!.rel!)!;
        const topInfo = info;
        const path = [v!.rel!];
        for (let j = lexerPos; j < k; j += 2) {
            const s = lexer[j + 1] as TokenValueNode<TokenType.Literal>;
            const next = info.subrels.get(s.val);
            if (!next) excParse("InexistentRelativeMember", [path.join(' : '), 'sub relative', s.val], s.ln as number, (s.col as number) - 1);
            info = next!;
            path.push(s.val);
        }
        const isProc = marker.type === 'ProcedureAccess';
        const target = isProc ? info.procs.get(mem.val) : info.consts.get(mem.val);
        if (target === undefined) excParse("InexistentRelativeMember", [path.join(' : '), isProc ? 'method' : 'property', mem.val], mem.ln as number, (mem.col as number) - 1);

        const rhs: Token[] = lexer.slice(k + 3, k + 3 + lookAheadReg(lexer.map(e => e.type), /^(?:(?!(Delimiter|LineBreak)).)+/, k + 3).length);
        if (rhs.length === 0) excParse("ExpectedToken", ['Expression', eq.type, 'end of line'], eq.ln as number, (eq.col as number) - 1);
        let value: AST<TokenType>[];
        if (isProc) {
            if (rhs.length !== 1 || rhs[0].type !== 'Block')
                excParse("ExpectedToken", ['Block', eq.type, rhs[0].type], rhs[0].ln as number, (rhs[0].col as number) - 1);

            // the new body sees what the old one did: its arguments, the reference value and the relative's members
            const m = target as NonNullable<vtype>;
            const rp = relParams.get(v!.rel!);
            add([]);
            scope++;
            try {
                if (rp) add({ name: rp.name, pType: pType(rp.rtype), ...typeInfo(rp.ctype) });
                for (const inf of info === topInfo ? [topInfo] : [topInfo, info]) {
                    for (const [n, t] of inf.consts) add({ name: n, pType: t });
                    for (const [, pr] of inf.procs) add(pr);
                }
                for (const a of m.args ?? []) 
                    add({ name: a.name, pType: pType(a.type.type), ...(pType(a.type.type) === 'Procedure' ? procsig(a.type) : typeInfo(a.type)) });
                relCtx.push([info, v!.rel!]);
                pendingRT = retSigOf(m);
                try { value = Parser([rhs[0]], true); } 
                finally { 
                    pendingRT = undefined; 
                    relCtx.pop(); 
                }
            } finally { invalidate(); }
        } else {
            const e = createEXPR(0, rhs) as Expression;
            if (consumed < rhs.length) unexpected(rhs[consumed]);
            value = BPREMoDbDMAS(e) as unknown as AST<TokenType>[];
            const got = typeOf(value[0]);
            if (!assignable(target as string, got, false))
                excParse("IncompatibleType", [got, target as string], ...posOf(value[0]).map((x, n) => n ? x - 1 : x) as [number, number]);
        }
        lexerPos = k + 3 + rhs.length;
        return { MemberAssign: {
            name: { n: root.val, l: root.ln as number, c: root.col as number }, rel: v!.rel, path: path.slice(1),
            kind: isProc ? 'method' : 'property', member: mem.val, val: value, l: eq.ln as number, c: eq.col as number
        } } as unknown as AST<TokenType>;
    }

    while(lexerPos < lexer.length && curToken.type !== 'ProgramExitCode0') {
        curToken = lexer[lexerPos++];
        // if it's an already-built AST node (e.g. a Call inside an argument)
        if(typeof (curToken as unknown as { type?: unknown })?.type !== 'string') { 
            output.push(curToken as unknown as AST<TokenType>);
            continue;
        }

        // 'x op= y' is 'x = x op \(y)' ('x #= y' is 'x = x # y'); the '=' must touch the operator
        const sOp = lexer[lexerPos], sEq = lexer[lexerPos + 1];
        if(curToken.type === 'Literal' && SUGAR[sOp?.type] && sEq?.type === 'AssignmentOperator' && sOp.ln === sEq.ln && (sOp.col as number) + 1 === sEq.col) {
            const gl = lexer[lexerPos - 2]?.type === 'ObjectAccess' && lexer[lexerPos - 3]?.type === 'Global'; // glob : x += 1
            const prev = lexer[lexerPos - (gl ? 4 : 2)];
            const afterState = prev?.type === 'Reference' && !['Jump', 'Regress'].includes(lexer[lexerPos - (gl ? 5 : 3)]?.type); // $a x -= 1
            if(prev && prev.type !== 'LineBreak' && prev.type !== 'Delimiter' && !afterState) unexpected(sOp); // not part of a declaration
            const nm = curToken as TokenValueNode<TokenType.Literal>;
            const target = vcheck(nm.val, nm.ln as number, nm.col as number, false, gl);
            const lmt: string[] = lexer.map(e => e.type); 
            const rhs: Token[] = lexer.slice(lexerPos + 2, lexerPos + 2 + lookAheadReg(lmt, /^(?:(?!(Delimiter|LineBreak)).)+/, lexerPos + 2).length);
            if(rhs.length === 0) excParse("ExpectedToken", ['Expression', sEq.type, 'end of line'], sEq.ln as number, (sEq.col as number) - 1);
            const grouped = ['Plus', 'Hyphen', 'Asterisk', 'ForwardSlash', 'Power'].includes(sOp.type); // 'x *= 2 + 3' multiplies by the whole '2 + 3'
            const toks: Token[] = [nm, sOp, ...(grouped ? [{ type: 'EscapedBlock', vals: rhs, ln: rhs[0].ln, col: rhs[0].col } as Token] : rhs)];
            const e = createEXPR(0, toks) as Expression;
            const used = consumed;
            if(used < toks.length) unexpected(toks[used]);
            const value = BPREMoDbDMAS(e);
            if(!assignable(target?.pType ?? '*', typeOf(value[0]), target?.nil))
                excParse("IncompatibleType", [typeOf(value[0]), target?.pType ?? '*'], ...posOf(value[0]).map((v, k) => k ? v - 1 : v) as [number, number]);
            lexerPos += 2 + rhs.length;
            output.push({ [TokenType.Assign]: {
                name: { n: nm.val, l: nm.ln as number, c: nm.col as number }, 
                ctype: { m: undefined }, val: value, sugar: sOp.type, ...(gl ? { glob: true } : {}),
                l: sEq.ln as number, c: sEq.col as number
            } } as unknown as AST<TokenType>);
            continue;
        }

        if (curToken.type === 'LeftAngleBracket' && /[a-zA-Z]+Type(Value)?$|Block|^TypeArray$/.test(lexer[lexerPos - 2].type)) inArg++;
        else if (curToken.type === 'RightAngleBracket' && inArg > 0) inArg--;
        
        else if(curToken.type === 'AssignmentOperator') {
            const ao: Assign = <Assign>{};
            const lmt: string[] = lexer.map(e => e.type);
            const bucket: string[] = lookBehindReg(lmt, /^(?:(?!(Delimiter|LineBreak)).)+/, lexerPos - 3);
            let part: Token[] = lexer.slice(lexerPos - 2 - bucket.length, lexerPos - 2);
            // 'glob : x = 5' assigns the existing global x (it never declares one)
            const gl = lexer[lexerPos - 3]?.type === 'ObjectAccess' && lexer[lexerPos - 4]?.type === 'Global';
            if (gl) {
                if (part.length > 2) unexpected(part[0]);
                part = [];
            }
            const dtypeI: number = bucket.findIndex(e => e.endsWith("DataType"));
            const dtype: string = (dtypeI > -1 ? bucket[dtypeI] : null) ?? '';
            const ultimate: Complex[] = EKT(part);
            const isassoc = ultimate[0]?.type === 'Association';
            const laBucket: string[] = lookAheadReg(lmt, /^(?:(?!(Delimiter|LineBreak)).)+/, lexerPos);
            if(ultimate.length > 1) excParse("MultiTypedVariable", [], part[0].ln as number, part[0].col as number);
            ao.ctype = { m: ultimate[0], l: lexer[bucket.length].ln as number, c: lexer[bucket.length].col as number };
            if(gl) (ao as Assign & { glob?: true }).glob = true;
            if(!gl && ultimate[0]) checkEtypes(ultimate[0], lexer[lexerPos - 2].ln as number, (lexer[lexerPos - 2].col as number) - 1);

            // error checking
            const name: TokenValueNode<TokenType> = (lexer[lexerPos - 2] as TokenValueNode<TokenType.Literal>);
            if(name.type !== 'Literal' || name.val === 'lack') excParse("InvalidVarName", [], name.ln as number, (name.col as number) - 1);
            ao.name = { n: name.val, l: name.ln as number, c: name.col as number };
            const [n, l, c] = [name.val, name.ln as number, name.col as number];
            if(ultimate[0] && ABSTRACT.has(ultimate[0].type)) excParse("AbstractType", [attbtc(ultimate[0].type) ?? ultimate[0].type], l, c - 1);
            const isProcType = ['Procedure', 'Algorithm', 'Function', 'Anonymous'].includes(ao.ctype.m?.type);
            if(isProcType && /^[A-Z][A-Z0-9]*$/.test(n)) excParse("ReservedProcedureName", [n], l, c - 1); // all-caps procedures are the casts
            if(ao.ctype.m?.ktypes?.some(k => k.t === 'recur') && !isProcType) excParse("UnapplicableKtype", ['recur', 'procedures'], l, c - 1);
            if(ao.ctype.m?.ktypes?.some(k => k.t === 'ovld') && !isProcType) excParse("UnapplicableKtype", ['ovld', 'procedures'], l, c - 1);
            if(part.length > 0 && relatives.has(n)) excParse("DuplicateVarName", [n], l, c - 1); // a relative's name is taken too
            if(part.length > 0) { if(exists(n) && !canOvld(n, ao.ctype.m)) excParse("DuplicateVarName", [n], l, c - 1); }
            else if(gl) vcheck(n, l, c, false, true);
            else if(!exists(n)) excParse("RequiredType", [n], l, c - 1);

            // 'rel.ctx(;name)': the literal is checked as if it was written inside that relative's creation
            const ctxKt = ao.ctype.m?.ktypes?.find(k => k.t === 'ctx');
            let ctxName: string | undefined;
            if (ctxKt) {
                if (ao.ctype.m.type !== 'Relative') 
                    excParse("UnapplicableKtype", ['ctx', 'rel'], l, c - 1);
                const cp = (ctxKt.p ?? []).filter(t => t.type !== 'LineBreak');
                const target = cp[1] as TokenValueNode<TokenType.Literal> | undefined;
                if (cp[0]?.type !== 'Context' || target?.type !== 'Literal' || cp.length !== 2)
                    excParse("ExpectedToken", ['context (;name)', 'ctx', cp[0]?.type ?? 'nothing'], l, c - 1);
                if (!relatives.has(target!.val))
                    excParse("InexistentVariable", [target!.val], target!.ln as number, (target!.col as number) - 1);
                ctxName = target!.val;
            }
            litCtx.push(ctxName);
            if (laBucket.length === 0) 
                excParse("ExpectedToken", ['Expression', curToken.type, lexer[lexerPos]?.type ?? 'end of file'], curToken.ln as number, (curToken.col as number) - 1);
            let val: Expression | [Ternary];
            try { val = createEXPR(0, lexer.slice(lexerPos++, laBucket.length + lexerPos)); }
            finally { litCtx.pop(); }
            const usedTokens = consumed;
            if(usedTokens < laBucket.length) {
                const stray = lexer[lexerPos - 1 + usedTokens];
                unexpected(stray);
            }
            // an opaque relative's value only goes where that relative is the type
            if (val.length === 1 && (val[0] as Any).type === 'Literal') {
                const src = avail().find(e => e?.name === (val[0] as TokenValueNode<TokenType.Literal>).val);
                if (src?.rel && opaqueRels.has(src.rel) && ao.ctype.m?.rel !== src.rel)
                    excParse("OpaqueRelative", [src.rel, attbtc(ao.ctype.m?.type) ?? ao.ctype.m?.type, src.rel], l, c - 1);
            }

            const v0: Token = val[0] as Token;
            const isproc = ['Procedure', 'Algorithm', 'Function', 'Anonymous'].includes(dtype.slice(0, -8));
            const isanon = ao.ctype.m?.type === 'Anonymous';
            if (isproc && v0 && ((v0.type === 'CurlyBlock' && !['Procedure', 'Anonymous'].includes(ao.ctype.m.type)) || (isanon && v0.type !== 'CurlyBlock')))
                excParse("AnonMismatch", [], v0.ln as number, (v0.col as number) - 1);
            // 'val' stays whatever type its first value had, 'ambg' has no type at all
            const declareP = (): string => ao.ctype.m.type === 'Ambiguous' ? '*' : ao.ctype.m.type === 'Value' ? (ao.val?.length === 1 ? typeOf(ao.val[0]) : '*') : isanon ? 'Procedure' : pType(ao.ctype.m.type);
            const registerVar = () => { 
                const pt = declareP();
                const lit = litInfo.get((ao.val?.[0] as Any)?.RelLiteral);
                add({ name: name.val, pType: pt, ...(pt === 'Procedure' ? procsig(ao.ctype.m) : typeInfo(ao.ctype.m)), ...(lit ? { lit } : {}),
                    ...(isanon ? { anon: true, rhs: [0, Infinity] as [number, number] } : {}) });
            };
            insctx({ acc: isproc ? 'p' : 'c', name: name.val, in: isproc });
            if (isproc) {
                if(part.length > 0) registerVar();
                insctx(...(ao.ctype.m?.args ?? []).map(e => ({ acc: 'r', name: e.name, in: false } as rctype)));
                add([]);
                scope++;
                // lhs arguments work the same as rhs
                for(const a of [...(ao.ctype.m ? procsig(ao.ctype.m).lhsArgs ?? [] : []), ...(ao.ctype.m?.args ?? [])])
                    add({   name: a.name, pType: pType(a.type.type), 
                            ...(pType(a.type.type) === 'Procedure' ? procsig(a.type) : typeInfo(a.type)) });
                
                pendingRT = retSigOf(procsig(ao.ctype.m));
                procPath.push(name.val);
                selfCalls.push({ name: name.val, recur: !!ao.ctype.m?.ktypes?.some(k => k.t === 'recur') });
                try { ao.val = Parser([v0], true); } 
                finally { 
                    pendingRT = undefined;
                    procPath.pop(); 
                    selfCalls.pop();
                }
                invalidate();
                const made = (ao.val?.[0] as Any)?.Procedure;
                if (isanon && made?.anon) {
                    const me = avail().filter(x => x?.name === name.val).at(-1)!;
                    me.args = Array.from({ length: made.arity }, (_, k) => ({
                        type: { type: 'Ambiguous', ktypes: [], etypes: [], args: undefined },
                        mods: new Set<string>(made.byref.includes(k + 1) ? ['Asterisk'] : []), name: '$' + (k + 1)
                    } as unknown as arg));
                    me.rhs = [made.arity, made.arity];
                }
                insctx({ acc: 'p', name: name.val, in: false, out: true });
            } else if ((isassoc || ['Value', 'Ambiguous'].includes(ultimate[0]?.type)) && v0?.type === 'AssociationBlock' && val.length === 1) {
                const slots = isassoc ? ao.ctype.m?.etypes ?? [] : [];
                if(isassoc && !slots.some(sl => sl.type.startsWith('@')) && !hasLabels(v0 as TokenMultiValueNode<TokenType.AssocBlock>))
                    excParse("InaccessibleAssociation", [n], l, c - 1);
                ao.val = [{ 
                    [TokenType.Association]: { 
                        ...AssocParse(slots, v0 as TokenMultiValueNode<TokenType.AssocBlock>), 
                        l: v0.ln as number, c: v0.col as number 
                    } }] as unknown as AST<TokenType>[];
            }

            else ao.val = val.length === 1 ? (v0.type === 'Block' && ['Procedure', 'Algorithm', 'Function'].includes(dtype) ? 
                    BPREMoDbDMAS(createEXPR(0, (<TokenMultiValueNode<TokenType>>v0).vals)) : Parser([v0], true)) 
                : BPREMoDbDMAS(val);

            if(dtype === 'CodeMacroDataType') {
                if(val.length > 1) excParse("MacroExpression", [], val[0].ln as number, val[0].col as number);
                console.log('cmacro', val);
                const cvals: Token[] = (val[0] as TokenMultiValueNode<TokenType.Cmacro>).vals;
                lexer.forEach((e, i, a) => {
                    if(i > lexerPos) if(e.type === 'MacroVar' && e.val === name.val) 
                        a.splice(i - 1, 2, ...MacroComb(a[i - 1], cvals[0]).concat(cvals.slice(1)));
                });
            } 

            // the value must fit what the variable was declared as (val and ambg are only checked when reassigned)
            if(!isproc && ao.val.length === 1) {
                const want = part.length > 0 ? 
                    (['Value', 'Ambiguous'].includes(ao.ctype.m.type) ? '*' : pType(ao.ctype.m.type)) 
                    : vcheck(n, l, c, false, gl)!.pType;
                const node = ao.val[0] as Any;

                // (...) not the same as anonm: {...}
                const anonProc = Object.keys(node)[0] === 'Procedure' && want !== 'Procedure';
                const nillable = part.length > 0 ? !!ao.ctype.m.ktypes?.some(k => k.t === 'cannil') : !!vcheck(n, l, c, false, gl)?.nil;
                if(!anonProc && !assignable(want, typeOf(node), nillable)) 
                    excParse("IncompatibleType", [typeOf(node), want], ...posOf(node).map((v, k) => k ? v - 1 : v) as [number, number]);
                if(!anonProc) checkElems(part.length > 0 ? ao.ctype.m : { type: 'Array', ...(vcheck(n, l, c, false, gl)?.ec ?? {}) } as Complex, node);
            }

            if(!isproc && part.length > 0) registerVar();
            lexerPos += laBucket.length;
            output.push({
                [TokenType.Assign]: { ...ao, l: curToken.ln as number, c: curToken.col as number }
            });
        } else if (curToken.type === 'ProceduralReturn') {
            const lmt: string[] = lexer.map(e => e.type);
            const bucket: Token[] = lexer.slice(lexerPos, lexerPos + lookAheadReg(lmt, /^(?:(?!Delimiter|LineBreak).)+/, lexerPos).length);
            let ret: AST<TokenType>[] = [];
            if(bucket.length > 0) {
                const e = createEXPR(0, bucket) as Expression;
                const used = consumed;
                if(e.length === 0 || used < bucket.length) {
                    const stray = bucket[e.length === 0 ? 0 : used];
                    unexpected(stray);
                }
                ret = BPREMoDbDMAS(e);
                if(ret.length === 1)
                    ret[0] = typeAssoc(ret[0], retRT.at(-1)?.rtc, 'returned association');
            }
            checkRet(ret, curToken.ln as number, (curToken.col as number) - 1);
            lexerPos += bucket.length;
            output.push({ 
                [TokenType.Return]: { return: ret, l: curToken.ln as number, c: curToken.col as number }
            });
        } else if (curToken.type === 'PrintOverride') {
            const lmt: string[] = lexer.map(e => e.type);
            const bucket: Token[] = lexer.slice(lexerPos, lexerPos + lookAheadReg(lmt, /^(?:(?!Delimiter|LineBreak).)+/, lexerPos).length);
            const args: AST<TokenType>[][] = [];
            args.push(...splitEXPR(bucket));

            lexerPos += bucket.length;
            output.push({
                [TokenType.PrOvd]: { 
                    args: args,
                    l: curToken.ln as number,
                    c: curToken.col as number
                }
            });
        } else if (curToken.type === 'Reference') { // $name: a state (what comes after it on the line is the next statement)
            const nm = (curToken as TokenValueNode<TokenType.Ref>).val;
            frame.seen.add(nm);
            output.push({ State: { 
                name: nm, l: curToken.ln as number, c: curToken.col as number 
            } } as unknown as AST<TokenType>);
        } else if (curToken.type === 'Jump' || curToken.type === 'Regress') {
            const target = lexer[lexerPos] as TokenValueNode<TokenType.Ref> | undefined;
            if(target?.type !== 'Reference') 
                excParse("ExpectedToken", ['State', curToken.type, target?.type ?? 'end of file'], curToken.ln as number, (curToken.col as number) - 1);
            lexerPos++;
            const mine = stateFrames.filter(f => f.proc === retRT.length);
            const back = mine.some(f => f.seen.has(target!.val));
            if(!mine.some(f => f.names.has(target!.val))) 
                excParse("InexistentState", [target!.val], target!.ln as number, (target!.col as number) - 1);
            if(curToken.type === 'Regress' && !back) 
                excParse("RegressForward", [target!.val], target!.ln as number, (target!.col as number) - 1);
            output.push({ [curToken.type]: { 
                name: target!.val, l: curToken.ln as number, c: curToken.col as number 
            } } as unknown as AST<TokenType>);
        } else if (curToken.type === 'SwitchStatement') {
            const bi = lexer.findIndex((t, q) => q >= lexerPos && t.type === 'Block');
            if(bi < 0) excParse("ExpectedToken", ['Block', curToken.type, 'end of file'], curToken.ln as number, curToken.col as number);
            const head = lexer.slice(lexerPos, bi);
            if(head.length === 0) excParse("ExpectedToken", ['Expression', curToken.type, 'Block'], curToken.ln as number, curToken.col as number);
            const sw = BPREMoDbDMAS(createEXPR(0, head) as Expression);
            if(consumed < head.length) unexpected(head[consumed]);
            const body = (lexer[bi] as TokenMultiValueNode<TokenType.Block>).vals.filter(t => !['LineBreak', 'Delimiter'].includes(t.type));
            const cases: { compare?: AST<TokenType>; values: AST<TokenType>[][]; block: AST<TokenType>[] }[] = [];
            let def: AST<TokenType>[] | undefined;
            const run = (blk: Token): AST<TokenType>[] => {
                add([]);
                scope++;
                try { return Parser((blk as TokenMultiValueNode<TokenType.Block>).vals); } 
                finally { invalidate(); }
            };
            for (let q = 0; q < body.length; q++) {
                const t = body[q];
                if (t.type === 'DefaultCase') {
                    if(def) excParse("DuplicateDefault", [], t.ln as number, (t.col as number) - 1);
                    if(body[q + 1]?.type !== 'Block') 
                        excParse("ExpectedToken", ['Block', t.type, body[q + 1]?.type ?? 'end of file'], t.ln as number, (t.col as number) - 1);
                    def = run(body[++q]);
                    continue;
                }
                // what comes before 'case' is its comparison: an anon, or a procedure, that gets the switch value and the case value
                let ci = q;
                while(ci < body.length && body[ci].type !== 'SwitchCase') ci++;
                if(ci >= body.length) unexpected(body[q]);
                const pre = body.slice(q, ci);
                let compare: AST<TokenType> | undefined;
                if (pre.length) {
                    const pv = pre[0].type === 'Literal' ? avail().find(x => x?.name === (pre[0] as TokenValueNode<TokenType.Literal>).val) : undefined;
                    if(pre.length !== 1 || !(pre[0].type === 'CurlyBlock' || pv?.pType === 'Procedure'))
                        excParse("InvalidCaseComparator", [], pre[0].ln as number, (pre[0].col as number) - 1);
                    compare = pre[0].type === 'CurlyBlock' ? Parser([pre[0]])[0] : Parser([pre[0]])[0];
                    const ar = (compare as Any)?.Procedure?.arity;
                    if(ar !== undefined && ar > 2) 
                        excParse("InvalidCaseComparator", [], pre[0].ln as number, (pre[0].col as number) - 1);
                }
                const caseTok = body[ci];
                let bk = ci + 1;
                while(bk < body.length && body[bk].type !== 'Block') bk++;
                const vt = body.slice(ci + 1, bk);
                if (vt.length === 0 || bk >= body.length) 
                    excParse("ExpectedToken", [vt.length === 0 ? 'Expression' : 'Block', caseTok.type, body[ci + 1]?.type ?? 'end of file'], caseTok.ln as number, (caseTok.col as number) - 1);
                const values: AST<TokenType>[][] = [];
                for (let pos = 0; pos < vt.length;) {
                    const e = BPREMoDbDMAS(createEXPR(pos, vt, true) as Expression);
                    if(consumed === 0) unexpected(vt[pos]);
                    pos += consumed;
                    values.push(e);
                    // without a comparison, the values are compared with the switch value: they have to be able to be equal
                    const [a, b] = [typeOf(sw[0]), typeOf(e[0])];
                    if (!compare && a !== '*' && b !== '*' && !assignable(a, b, true) && !assignable(b, a, true))
                        excParse("IncompatibleType", [b, a], ...posOf(e[0]).map((v, n) => n ? v - 1 : v) as [number, number]);
                }
                cases.push({ ...(compare ? { compare } : {}), values, block: run(body[bk]) });
                q = bk;
            }
            output.push({ Switch: { 
                value: sw, cases, ...(def ? { def } : {}), 
                l: curToken.ln as number, c: curToken.col as number 
            } } as unknown as AST<TokenType>);
            lexerPos = bi + 1;
        } else if (curToken.type === 'IfStatement' || curToken.type === 'ElseIfStatement') {
            const e = curToken.type.includes('Else');
            const lmt: string[] = lexer.map(e => e.type);
            const lar: number = lexerPos + lookAheadReg(lmt, /^(?!Block$)/, lexerPos).length;
            const blockTok = lexer[lar] as { type: 'Block', vals: Token[] } | undefined;
            if(!blockTok || blockTok.type !== 'Block')
                excParse("ExpectedToken", ['Block', curToken.type, blockTok?.type ?? 'end of file'], curToken.ln as number, curToken.col as number);

            const condTokens = lexer.slice(lexerPos, lar);
            if (condTokens.length === 0)
                excParse("ExpectedToken", ['Condition', curToken.type, 'Block'], blockTok.vals[0].ln!, blockTok.vals[0].col! - 1);
            const condExpr = createEXPR(0, condTokens) as Expression;
            const condUsed = consumed;
            if (condExpr.length === 0 || condUsed < condTokens.length) unexpected(condTokens[condExpr.length === 0 ? 0 : condUsed]);
            const condition: AST<TokenType>[] = BPREMoDbDMAS(condExpr);
            add([]);
            scope++;
            output.push({
                [TokenType[`${e ? 'Else' : ''}If`]]: {
                    condition,
                    block: Parser((lexer[lar] as {type:'Block',vals:Token[]}).vals),
                    l: curToken.ln as number,
                    c: curToken.col as number
                }
            });
            invalidate();
            lexerPos = lar + 1;
        } else if (curToken.type === 'ElseStatement') {
            const blockTok = lexer[lexerPos] as { type: 'Block', vals: Token[] } | undefined;
            if(!blockTok || blockTok.type !== 'Block')
                excParse("ExpectedToken", ['Block', curToken.type, blockTok?.type ?? 'end of file'], curToken.ln as number, curToken.col as number);

            add([]);
            scope++;
            output.push({
                [TokenType.Else]: { 
                    block: Parser(blockTok.vals),
                    l: curToken.ln as number,
                    c: curToken.col as number
                }
            });
            invalidate();
            lexerPos++;
        } else if (curToken.type === 'RelativeCreation' && (curToken as Any).ext) {
            output.push(RelExtend(curToken as TokenMultiValueNode<TokenType.RelCreate> & { ext: '+' | '=' | '!' | '-' }, lexer[lexerPos - 2]));
        } else if (curToken.type === 'RelativeCreation') {
            const relative: CustomRelative = <CustomRelative>{ name: '', param: undefined, parent: relParent(lexer, lexerPos - 2), consts: [], procs: [], subrels: [] };
            if (relative.parent === 'glob' && procPath.length) relative.parent = 'glob : ' + procPath.join(' : ');
            const vals: Token[] = (curToken as TokenMultiValueNode<TokenType.RelCreate>).vals.filter(t => t.type !== 'LineBreak');
            const first: Token = vals[0];
            // source :: num<glob:num ref> :: states a compiler-made type in the source layer
            const toSource = lexer[lexerPos - 2]?.type === 'Literal' && (lexer[lexerPos - 2] as TokenValueNode<TokenType.Literal>).val === 'source';
            if (toSource) {
                if (!isSourceFile) excParse("AttemptedSourceAltering", [], lexer[lexerPos - 2].ln as number, (lexer[lexerPos - 2].col as number) - 1);
                relative.parent = 'source';
            }
            const madeName = first?.type.endsWith('DataType') && toSource ? attbtc(first.type.slice(0, -8)) : undefined;
            if (first?.type !== 'Literal' && !madeName)
                excParse("ExpectedToken", ['Literal', '::', first?.type ?? 'nothing'], curToken.ln as number, curToken.col as number, /\:/);
            relative.name = madeName ?? (first as TokenValueNode<TokenType.Literal>).val;

            if (relatives.has(relative.name) || exists(relative.name)) 
                excParse("DuplicateVarName", [relative.name], first.ln as number, (first.col as number) - 1);
            const info: RelInfo = { consts: new Map(), procs: new Map(), subrels: new Map() };
            let relI = 1;
            const registered: string[] = []; // the names of the encapsulated types, they stand for any type inside the relative
            try {
                // [E ?F ??G]: the encapsulated types
                if (['Array', 'Indexing'].includes(vals[relI]?.type)) {
                    const encaps = (vals[relI++] as TokenMultiValueNode<TokenType>).vals;
                    const found: { name: string, mod?: '?' | '??' }[] = [];
                    let mod: '?' | '??' | undefined;
                    for (const e of encaps) {
                        if (e.type === 'QuestionMark' || e.type === 'InfiniteArguments') 
                            mod = e.type === 'QuestionMark' ? '?' : '??';
                        else if (e.type === 'Literal' && !found.some(f => f.name === e.val) && !userTypes.has(e.val)) { 
                            found.push({ name: e.val, ...(mod ? { mod } : {}) }); 
                            mod = undefined; 
                        } else excParse("InvalidEncapsulationCreation", [], e.ln as number, e.col as number);
                    }
                    if(found.length === 0 || mod) 
                        excParse("InvalidEncapsulationCreation", [], (vals[relI - 1].ln as number), (vals[relI - 1].col as number));
                    relative.etypes = found;
                    for(const f of found) { 
                        userTypes.set(f.name, { type: f.name, ktypes: [], etypes: [], args: undefined }); 
                        tparams.add(f.name);
                        registered.push(f.name); 
                    }
                }

                // '<type ref>': the type the relative's variables hold (no reference value makes it a functional type)
                if (vals[relI]?.type === 'LeftAngleBracket') {
                    let d = 0, close = relI;
                    for (; close < vals.length; close++) {
                        if (vals[close].type === 'LeftAngleBracket') d++;
                        else if (vals[close].type === 'RightAngleBracket' && --d === 0) break;
                    }
                    const [ref, ...more] = ArgsParse(vals.slice(relI + 1, close), vals[relI]);
                    if(!ref || more.length) 
                        excParse("ExpectedToken", ['Reference value', '<', more.length ? 'several' : '>'], vals[relI].ln as number, vals[relI].col as number);
                    relative.param = { rtype: ref.type.type, name: ref.name, ctype: ref.type };
                    relI = close + 1;
                }
                add([]);
                scope++;

                if(relative.param) add({ name: relative.param.name, pType: pType(relative.param.rtype), ...typeInfo(relative.param.ctype) });
                if(relative.param) userTypes.set(relative.name, relative.param.ctype!); // methods can name the relative as a type
                // the relative can be named inside its own body (r # a, r v = ..., recursive types); its members appear as they are declared
                relatives.set(relative.name, info);
                if(relative.param) relParams.set(relative.name, relative.param);
                if(relative.etypes) relEtypes.set(relative.name, relative.etypes);
                relParents.set(relative.name, relative.parent.split(' & '));
                relScope.set(relative.name, scope - 1);
                try { RelMembers(vals.slice(relI), relative, info, relative.param?.name); } 
                finally { invalidate(); }
            } finally { registered.forEach(n => { userTypes.delete(n); tparams.delete(n); }); }
            if((curToken as Any).opaque) {
                if(!relative.param) 
                    excParse("OpaqueWithoutRef", [relative.name], curToken.ln as number, curToken.col as number);
                relative.opaque = true;
                opaqueRels.add(relative.name);
            }
            if(relative.param) relParams.set(relative.name, relative.param);
            if(relative.etypes) relEtypes.set(relative.name, relative.etypes);
            relatives.set(relative.name, info);
            relParents.set(relative.name, relative.parent.split(' & '));
            relScope.set(relative.name, scope);
            // a reference type gets its casting procedure '_NAME' (like the built-in types do), so its name can't be the same case-insensitive
                for(const other of relatives.keys())
                    if(other !== relative.name && other.toUpperCase() === relative.name.toUpperCase() && (relative.param || relParams.has(other)))
                        excParse("AmbiguousCastName", [relative.name, other], curToken.ln as number, (curToken.col as number) - 1);
                const castClash = relative.param ? avail().find(e => e?.name === relative.name.toUpperCase() && e.pType === 'Procedure') : undefined; 
                if (castClash) 
                    excParse("AmbiguousCastName", [relative.name, castClash.name.toLowerCase()], curToken.ln as number, (curToken.col as number) - 1);

                if (relative.param) {
                    if(/^[A-Z][A-Z0-9]*$/.test(relative.name)) 
                        excParse("ReservedRelativeName", [relative.name], curToken.ln as number, (curToken.col as number) - 1);

                    add({
                        name: relative.name.toUpperCase(), pType: 'Procedure', lhs: 0, rhs: [1, 1], rt: pType(relative.param.rtype),
                        args: [{ 
                            type: { type: 'Ambiguous', ktypes: [], etypes: [], args: undefined }, 
                            mods: new Set<string>([TokenType.Unary]), name: 'x' 
                        } as unknown as arg],
                        lhsArgs: []
                    });
                }
            output.push({ [TokenType.CustRel]: { ...relative, l: curToken.ln as number, c: curToken.col as number }  });
        } else if (curToken.type === 'Literal' && !inArg && subAssign(lexerPos)) {
            output.push(subAssignMain(curToken as TokenValueNode<TokenType.Literal>, subAssign(lexerPos)!));
        } else if (curToken.type === 'Literal' && !inArg && memberAssign(lexerPos) > -1) {
            output.push(memberAssignMain(curToken as TokenValueNode<TokenType.Literal>));
        } else if (callHead(lexer, lexerPos - 1) > -1) {
            const [call, next] = callAt(lexer, lexerPos - 1);
            output.push(call as unknown as AST<TokenType>);
            lexerPos = next;
        } else if (['Number', 'String', 'Character', 'Boolean', 'Nil', 'Lack', 'Literal'].includes(curToken.type) && 'val' in curToken) {
            // 'customRel var = 5'
            const typed = curToken.type === 'Literal' && userTypes.has(curToken.val) && typedHead(lexer, lexerPos); 

            // cannot assign ftypes to variables
            if(curToken.type === 'Literal' && relatives.has(curToken.val) && !userTypes.has(curToken.val) && typedHead(lexer, lexerPos))
                excParse("FunctionalType", [curToken.val], curToken.ln as number, (curToken.col as number) - 1);

            // v _ put 3 on its own: a call of a method of v's relative
            let pk = lexerPos;
            while (lexer[pk]?.type === 'ObjectAccess' && lexer[pk + 1]?.type === 'Literal') pk += 2;
            if (curToken.type === 'Literal' && !inArg && !typed && lexer[pk]?.type === 'ProcedureAccess' && callHead(lexer, pk) > -1 && avail().find(e => e?.name === curToken.val)?.rel) {
                const e = createEXPR(lexerPos - 1, lexer) as Expression;
                lexerPos += consumed - 1;
                output.push(...BPREMoDbDMAS(e) as unknown as AST<TokenType>[]);
            }

            else if (lexer[lexerPos]?.type !== 'AssignmentOperator' && !inArg && !typed && !(curToken.type === 'Literal' && headsRelative(lexer, lexerPos))) {
                if (curToken.type === 'Literal') procConv(curToken, lexer, lexerPos, true);
                else output.push({ 
                    [curToken.type]: curToken.val, 
                    l: curToken.ln as number, 
                    c: curToken.col as number 
                });
            }
        } else if (curToken.type === 'For') {
            const [head, body] = loopHead(curToken);
            const [l, c] = [curToken.ln as number, curToken.col as number];
            if (head.length === 0) excParse("ExpectedToken", ['Expression', curToken.type, 'Block'], l, c);

            // classic for loop header ie 'for \(init) \(condition) \(step)'
            if(head.length === 3 && head.every(t => t.type === 'EscapedBlock')) {
                const [init, cond, step] = head as TokenMultiValueNode<TokenType.EBlock>[];
                output.push(inLoopScope([], () => ({ [TokenType.For]: {
                    init: Parser(init.vals),
                    condition: foldExpression(cond.vals, cond),
                    step: Parser(step.vals),
                    action: Parser(body),
                    l, c
                } })));
            } else {
                // counting: for <to>, for <from> <to>, for <from> <to> <step>, each optionally preceded by a new loop variable name (for i 2 n)
                // up (step > 0, the default) stops before 'to'; down (step < 0) includes 'to'
                const named = head.length > 1 && head[0].type === 'Literal' && !exists((head[0] as TokenValueNode<TokenType.Literal>).val);
                const name = named ? newName(head[0]) : undefined;
                const args = splitEXPR(head.slice(named ? 1 : 0));
                if(args.length > 3) unexpected(args[3][0]);
                for(const a of args) {
                    const t = typeOf(a[0]);
                    if(t !== 'Number' && t !== '*') 
                        excParse("IncompatibleType", [t, 'Number'], ...posOf(a[0]).map((v, k) => k ? v - 1 : v) as [number, number]);
                }
                const stepN = args[2]?.[0] as Any;
                if(stepN?.Number !== undefined && Number(stepN.Number) === 0) 
                    excParse("InvalidForIteration", [], stepN.l, stepN.c - 1);

                const [from, to, step] = args.length === 1 ? [undefined, args[0], undefined] : [args[0], args[1], args[2]];
                output.push(inLoopScope(name ? [{ name, pType: 'Number' }] : [], () => ({ [TokenType.For]: {
                    ...(name ? { name } : {}), ...(from ? { from } : {}), 
                    to, ...(step ? { step } : {}), action: Parser(body), l, c
                } })));
            }
        } else if (curToken.type === 'While') {
            const [head, body] = loopHead(curToken);
            if (head.length === 0) excParse("ExpectedToken", ['Condition', curToken.type, 'Block'], curToken.ln as number, curToken.col as number);
            output.push({ [TokenType.While]: {
                condition: foldExpression(head, curToken),
                action: inLoopScope([], () => Parser(body)),
                l: curToken.ln as number, c: curToken.col as number
            } });
        } else if (curToken.type === 'Iterate') {
            // iter <iterable> <element> <index>?
            const [head, body] = loopHead(curToken);
            const [l, c] = [curToken.ln as number, curToken.col as number];
            if(head.length === 0) excParse("ExpectedToken", ['Iterable', curToken.type, 'Block'], l, c);
            const e = createEXPR(0, head) as Expression;
            const used = consumed;
            if(e.length === 0) unexpected(head[0]);

            const iterable = BPREMoDbDMAS(e);
            const it = typeOf(iterable[0]);
            if(!['Array', 'String', 'Association', '*'].includes(it)) 
                excParse("IncompatibleType", [it, 'Iterable'], ...posOf(iterable[0]).map((v, k) => k ? v - 1 : v) as [number, number]);

            const nameToks = head.slice(used);
            if (nameToks.length === 0) excParse("ExpectedToken", ['Literal', 'element name', 'Block'], l, c);
            if (it !== 'Association' && nameToks.length > 2) unexpected(nameToks[2]);
            const names = nameToks.map(newName);
            if(new Set(names).size !== names.length) 
                excParse("DuplicateVarName", [names.find((n, k) => names.indexOf(n) !== k) as string], l, c);

            const vars: vtype[] = names.map((name, k) => 
                ({ name, pType: (it === 'Association' ? '*' : (k === 1 ? 'Number' : (it === 'String' ? 'String' : '*'))) }));
            
            output.push({ [TokenType.Iter]: {
                iterable, names,
                action: inLoopScope(vars, () => Parser(body)),
                l, c
            } });
        } else if (curToken.type === 'Array' && !inArg) {
            output.push({
                [TokenType.Array]: { 
                    values: curToken.vals.map(e => Parser([e])),
                    l: curToken.ln as number,
                    c: curToken.col as number
                }
            });
        } else if (curToken.type === 'Indexing' && lexer[lexerPos - 2]?.type === 'Literal' && userTypes.has((lexer[lexerPos - 2] as TokenValueNode<TokenType.Literal>).val) && (inArg > 0 || typedHead(lexer, lexerPos - 1))) {
            //
        } else if (curToken.type === 'Indexing') {
            const prev: Token = lexer[lexerPos - 2];
            const prevExpand: Expression = (['Block', 'Array', 'EBlock'].includes(prev.type) ? createEXPR(0, (prev as TokenMultiValueNode<TokenType.Block | TokenType.Array | TokenType.EBlock>).vals) : [prev]) as Expression;
            output[output.length - 1] = {
                [TokenType.Indexing]: {
                    arr: Parser(prevExpand as Token[]),
                    vals: Parser(createEXPR(0, curToken.vals) as Token[]),
                    l: curToken.ln as number,
                    c: curToken.col as number
                }
            };
        } else if (curToken.type === 'SelfParameter' || (curToken.type === 'Asterisk' && lexer[lexerPos]?.type === 'SelfParameter' && lexer[lexerPos].ln === curToken.ln && lexer[lexerPos].col === (curToken.col as number) + 1)) {
            // a $ standing for an argument, or '*$' for anon pass by ref
            const ctx = anonCtx.at(-1);
            const at = curToken;
            const run = (curToken as Any).val !== undefined ? { n: Number((curToken as Any).val), byref: !!(curToken as Any).byref, next: lexerPos } : selfRun(lexer, lexerPos - 1);
            if (!ctx) 
                excParse("SelfOutsideAnon", [], at.ln as number, (at.col as number) - 1);
            ctx.max = Math.max(ctx.max, run.n);
            if (run.byref) ctx!.byref.add(run.n);
            if ((curToken as Any).val === undefined && lexer[run.next]?.type === 'AssignmentOperator') {
                let end = run.next + 1;
                while (end < lexer.length && !['LineBreak', 'Delimiter'].includes(lexer[end].type)) 
                    end++;
                const rhs = lexer.slice(run.next + 1, end);
                if (rhs.length === 0) 
                    excParse("ExpectedToken", ['Expression', 'AssignmentOperator', lexer[end]?.type ?? 'end of file'], lexer[run.next].ln as number, (lexer[run.next].col as number) - 1);
                const e = createEXPR(0, rhs) as Expression;
                if (consumed < rhs.length) 
                    unexpected(rhs[consumed]);
                lexerPos = end;
                output.push({ ArgAssign: {
                    index: run.n, byref: run.byref, value: BPREMoDbDMAS(e),
                    l: at.ln as number, c: at.col as number
                }} as unknown as AST<TokenType>);
            } else {
                if ((curToken as Any).val === undefined) 
                    lexerPos = run.next;
                output.push({ ArgRef: {
                    index: run.n, byref: run.byref, 
                    l: at.ln as number, c: at.col as number
                }} as unknown as AST<TokenType>);
            }
        } else if (curToken.type === 'CurlyBlock') {
            // anon literal: '{...}'
            const v: Token[] = curToken.vals;
            const sig = pendingRT;
            pendingRT = undefined;
            const ctx = { max: 0, byref: new Set<number>() };
            anonCtx.push(ctx);
            retRT.push(sig ?? { anon: true });
            add([]);
            scope++;
            try {
                const expr = createEXPR(0, v);
                const used = consumed;
                const single = used === v.length ? BPREMoDbDMAS(expr) : undefined;
                if (single?.length && sig && !sig.fn)
                    checkRet(single, curToken.ln as number, (curToken.col as number) - 1);
                output.push({
                    [TokenType.Proc]: {
                        act: single ? [{ [TokenType.Return]: { return: single } }] : Parser(v),
                        anon: true, arity: ctx.max, byref: [...ctx.byref],
                        l: curToken.ln as number, c: curToken.col as number
                    }
                } as unknown as AST<TokenType.Proc>);
            } finally {
                retRT.pop();
                anonCtx.pop();
                invalidate();
            }
        } else if (curToken.type === 'EscapedBlock') {
            const inner = createEXPR(0, curToken.vals) as Expression;
            const used = consumed;
            if(used < curToken.vals.length) {
                const stray = curToken.vals[used];
                unexpected(stray);
            }
            output.push(...BPREMoDbDMAS(inner));
        } else if (curToken.type === 'AssociationBlock') {
            const node = { [TokenType.Association]: {
                ...AssocParse([], curToken as TokenMultiValueNode<TokenType.AssocBlock>),
                l: curToken.ln as number, c: curToken.col as number
            } };
            rawAssoc.set(node, curToken);
            output.push(node);
        } else if (curToken.type === 'Block' && lexer[lexerPos - 2]?.type !== 'KineticTypeValue') {
            const v: Token[] = curToken.vals;
            const sig = pendingRT;
            pendingRT = undefined;
            retRT.push(sig ?? { anon: true });

            try {
                const expr = createEXPR(0, v);
                const used = consumed;
                const single = used === v.length ? BPREMoDbDMAS(expr) : undefined;

                // a body that is one expression returns it, which a function never does
                if (single?.length && sig && !sig.fn)
                    checkRet(single, curToken.ln as number, (curToken.col as number) - 1);
                output.push({
                    [TokenType.Proc]: {
                        act: single ? [{
                            [TokenType.Return]: {
                                return: single
                            }
                        }] : Parser(v),
                        l: curToken.ln as number,
                        c: curToken.col as number
                    }
                } as unknown as AST<TokenType.Proc>);
            } finally { retRT.pop(); }
        } 
    }
    stateFrames.pop();
    return output;
}

export const _AST: AST<TokenType>[] = Parser(lexed);
export default variables;
console.dir(_AST, { depth: Infinity });

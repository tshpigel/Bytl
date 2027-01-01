import type { Token, NthD } from "../misc/general/tokens.ts";
import { TOKENMAP, TokenType, ktypes } from "../misc/general/tokens.ts";
import { lookAheadStr, lookAheadReg, lookBehindReg } from "../misc/general/looks.ts";
import { exception, Exceptions } from "../misc/exceptions.ts";

export const fname = `${Deno.args[0]}.bytl`;
export const CODE = new TextDecoder('utf-8').decode(await Deno.readFile(fname));

let inRelCrt = false;
let ln = 1;
let col = 1;

export function Lexer(code: string) : Token[] {
    function excLex(t: keyof typeof Exceptions, args: string[], l: number, c: number, rgx = /[^\W_]/): void {
        exception(t, args, l, c, code, 'Lex', rgx);
    }
    const macros: string[] = [];
    const output: Token[] = [];
    let curPos = 0;
    function cadd(val: number): void { curPos += val; col += val; }

    function nested(opening: string, closing: string, addToCurPos: (value: number) => void, propName: 'Array' | 'Block' | 'EBlock' | 'CurlyBlock' | 'SubRel' | 'TypeArr' | 'Indexing', fullrgx = false): void {
        const bucket = lookAheadReg(code, new RegExp(fullrgx ? closing : `[^\\${closing}]`), curPos);
        const bi: number = bucket.indexOf(opening);
        const [bl, bc] = [ln, col]; // where the block's content starts
        if(bi > -1 && opening !== "") {
            let nestCount = 1;
            const nestIndex: number[] = [];
            while(nestCount > 0 && curPos < code.length) {
                if(code[curPos] === opening) {
                    nestCount++;
                    nestIndex.push(curPos);
                } else if (code[curPos] === closing) {
                    nestIndex.push(curPos);
                    nestCount--;
                }
                addToCurPos(1);
            }
            if (nestCount > 0) 
                excLex("UnclosedBracket", [opening], bl, bc - 1);
            const cni: number[] = [nestIndex[0], nestIndex.slice(-1)[0]];
            output.push({
                type: TokenType[propName],
                vals: Lexer(code.slice(cni[0] - lookBehindReg(code, new RegExp(fullrgx ? opening : `[^\\${opening}]`), cni[0] - 1).length, cni[1])),
                ln: bl, col: bc - 1
            });
            col++; // closing bracket
        } else {
            if (!fullrgx && code[curPos + bucket.length] !== closing) 
                excLex("UnclosedBracket", [opening], bl, bc - 1);
            output.push({
                type: TokenType[propName],
                vals: Lexer(bucket.join('')),
                ln: bl, col: bc - 1
            });
            curPos += bucket.length + 1;
            col++;
        }
    }

    function special(name: 'RegExp' | 'Cmacro') {
        const [sl, sc] = [ln, col];
        cadd(2);
        const bucket: string[] = lookAheadReg(code, /(?<=\\)\}|[^}]/, curPos);
        const [cl, cc] = [ln, col];
        if(name === 'RegExp')
            output.push({
                type: TokenType.RegExp,
                val: bucket.join('').trim(),
                ln: sl, col: sc
            });
        else if (name === 'Cmacro') 
            output.push({
                type: TokenType.Cmacro,
                vals: Lexer(bucket.join('').trim()),
                ln: sl, col: sc
            });

        const skipped = bucket.join('');
        const nl = skipped.split('\n').length - 1;
        ln = cl + nl;
        col = nl > 0 ? skipped.length - skipped.lastIndexOf('\n') : cc + skipped.length;
        curPos += bucket.length + 1;
        col++;
    }

    function assocBlock() {
        cadd(1);
        let depth = 1;
        let i = curPos;
        while(i < code.length) {
            const cur = code[i];
            if(cur === "'" || cur === '"') {
                i++;
                while(i < code.length && code[i] !== cur)
                    i += code[i] === '\\' ? 2 : 1;
                i++;
            } else if (cur === '[' && code[i + 1] === ':') { 
                depth++; 
                i += 2; 
            } else if (cur === ':' && code[i + 1] === ']') { 
                if(--depth === 0) 
                    break; 
                i += 2; 
            } else i++;
        }

        if(depth > 0) excLex("UnclosedBracket", ['[:'], ln, col);
        const within = code.slice(curPos, i);
        const [l, c] = [ln, col];
        const vals = Lexer(within);
        output.push({
            type: TokenType.AssocBlock,
            vals, ln: l, col: c
        });
        curPos = i + 2;
        col += 2;
    }

    while(curPos < code.length) {
        const EOF = !code[curPos];
        const curToken = code[curPos];
        if(curToken === ' ' && curToken + code.slice(curPos, curPos + 2) !== '   ') {
            cadd(1);
            continue;
        } 
        
        else if (curToken === `"`) {
            cadd(1);
            const bucket = lookAheadReg(code, /[^"]/, curPos);
            output.push({
                type: TokenType.String,
                val: bucket.join(''),
                ln, col: col - 1
            });

            cadd(bucket.length + 1);
            continue;
        } else if (curToken === `'`) {
            cadd(1);
            const bucket = lookAheadReg(code, /[^']/, curPos);
            if (bucket.length > 1 && !/\\./.test(bucket.join('')))
                excLex("SingleQuotedString", [], ln, col - 1, /[^']/);
            output.push({
                type: TokenType.Char,
                val: bucket.join(''),
                ln, col
            });
            cadd(bucket.length + 1);
            continue; 
        } else if (curToken === '^' && code[curPos - 1] && code[curPos - 1] === '^') {
            output.pop();
            const bucket = lookAheadReg(code, /./, curPos);
            cadd(bucket.length);
            continue;
        } else if (curToken === `[`) {
            cadd(1);
            if (code[curPos] === ':') { assocBlock(); continue; }

            const last = output?.[output.length - 1];
            const os0: string = (last ?? {type:''}).type;
            
            const type = os0.slice(-8) !== 'DataType' ? 'Array' : 'TypeArr';
            nested('[', ']', cadd, /[\s(\[{*@?]/.test(code[curPos - 2]) || !last || last?.type.includes("DataType") ? type : 'Indexing');
            continue;
        } else if (curToken === `(`) {
            cadd(1);
            if(output[output.length - 1] && output?.[output.length - 1]?.type === 'Backslash') {
                output.pop();
                nested('(', ')', cadd, 'EBlock');
            } else nested('(', ')', cadd, 'Block');
            continue;
        } else if (curToken === `\``) {
            cadd(1);
            let matched = false;
            while(curPos < code.length && !matched) {
                cadd(1);
                if(code[curPos] === '\n') { ln++; col = 1; }
                else if (code[curPos] === `\``) {
                    matched = true;
                    cadd(1);
                }
            }
            continue;
        }
        else if (curToken === `{`) {
            cadd(1);
            if(code[curPos] !== `{`) nested('{', '}', cadd, 'CurlyBlock');
            continue;
        } 
        else if (curToken === 'r' && code[curPos + 1] === '{') {
            special('RegExp');
            continue;
        } else if (curToken === 'c' && code[curPos + 1] === '{') {
            if(output[output.length - 1] && output[output.length - 1].type === 'AssignmentOperator') {
                const secondLast: Token = output[output.length - 2];
                if(secondLast.type === 'Literal')
                    macros.push(secondLast.val)
            }
            special('Cmacro');
            continue;
        } else if (curToken === ':' && code[curPos + 1] !== ':' && output.findLast(t => t.type !== 'Space')?.type === 'AssignmentOperator') {
            cadd(1);
            const was = inRelCrt;
            inRelCrt = true;
            nested(":", ";", cadd, "SubRel");
            inRelCrt = was;
            continue;
        } else if ((curToken === '\\' && code[curPos + 1] === ':' && code[curPos + 2] !== ':') || 
                (curToken === ':' && code[curPos + 1] !== ':' && output.findLast(t => t.type !== 'Space')?.type === 'AssignmentOperator') || 
                (curToken === ':' && code[curPos + 1] !== ':' && inRelCrt && ['LineBreak', 'Delimiter', undefined].includes(output.findLast(t => t.type !== 'Space')?.type))) {
            const [bl, bc] = [ln, col];
            cadd(curToken === '\\' ? 2 : 1);
            let i = curPos, brackets = 0, open = 1;
            const atLineStart = (k: number): boolean => {
                let j = k - 1;
                while (j >= curPos && (code[j] === ' ' || code[j] === '\t')) j--;
                return j < curPos || code[j] === '\n' || (code[j] === '\\' && code[j - 1] === '\\');
            };
            for (; i < code.length && open > 0; i++) {
                const ch = code[i];
                if (ch === '"' || ch === "'")
                    for (i++; i < code.length && code[i] !== ch; i += code[i] === '\\' ? 2 : 1); 
                else if ('([{'.includes(ch)) brackets++;
                else if (')]}'.includes(ch)) brackets--;
                else if (ch === '\\' && code[i + 1] === ':' && code[i + 2] !== ':') { open++; i++; } 
                else if (ch === ':' && code[i + 1] !== ':' && code[i - 1] !== ':' && brackets === 0 && atLineStart(i)) open++;
                else if (ch === ';' && brackets === 0) {
                    if (code[i + 1] === undefined || /[\s)\\]/.test(code[i + 1])) { 
                        if(--open === 0) break; 
                    } else if (code[i + 1] === ';') i++;
                }
            }
            if(open > 0) excLex("UnclosedBracket", ['\\:'], bl, bc - 3);
            const was = inRelCrt;
            inRelCrt = true;
            const vals = Lexer(code.slice(curPos, i)); // it moves ln and col to where the literal ends
            inRelCrt = was;
            output.push({ type: TokenType.SubRel, vals, ln: bl, col: bc - 1 });
            curPos = i + 1;
            col++;
            continue;
        } else if (curToken === ':' && inRelCrt && ['LineBreak', 'Delimiter', undefined].includes(output.findLast(t => t.type !== 'Space')?.type)) {
            cadd(1);
            nested(":", ";", cadd, 'SubRel');
            continue;
        } else if (curToken === ':' && code[curPos + 1] === ':') {
            cadd(2);
            const ext: string | undefined = ['+', '=', '-'].includes(code[curPos]) ? code[curPos] : undefined;
            if (ext) cadd(1);
            const opaque = !ext && code[curPos] === '!';
            if(opaque) cadd(1);

            const bucket: string[] = [];
            inRelCrt = true;
            const [rl, rc] = [ln, col];
            while(code.slice(curPos, curPos + 2) !== "::" && curPos < code.length) {
                bucket.push(code[curPos++]);
            }
            if (curPos >= code.length) excLex("UnclosedBracket", ['::'], rl, rc - 3);
            output.push({
                type: TokenType.RelCreate,
                vals: Lexer(bucket.join('')),
                ...(ext ? { ext } : {}),
                ...(opaque ? { opaque } : {}),
                ln: rl, col: rc - 2
            });
            cadd(2);
            inRelCrt = false;
            continue;
        } else if (curToken === '$' && code[curPos + 1] && /[a-zA-Z]/.test(code[curPos + 1])) {
            const refName: string = lookAheadReg(code, /[^\W]/, curPos + 1).join('');
            output.push({
                type: TokenType.Ref,
                val: refName,
                ln, col
            });
            cadd(refName.length + 2);
            continue;
        } 

        let match = false;

        for(const { key, val } of TOKENMAP) {
            if(!lookAheadStr(code, key, curPos)) continue;
            if(/[a-zA-Z]/.test(key) && lookAheadReg(code, /[a-zA-Z]/, curPos).join('') !== key) continue;

            output.push({
                ...val as Token,
                ln, col
            });
            cadd(key.length);
            if(key === '\n') { ln++; col = 1; }
            match = true;
            break;
        }

        const litRegex = /[a-zA-Z]/;
        const litRegexNext = /[a-zA-Z0-9]/;

        const numRegex = /\d/;
        const numRegexNext = /\d|\./;
        if(litRegex.test(curToken)) {
            const bucket = lookAheadReg(code, litRegex, curPos, litRegexNext).join('');
            if(['true', 'false'].includes(bucket)) {
                output.push({
                    type: TokenType.Bool,
                    val: bucket,
                    ln, col
                });
            } else if (macros.includes(bucket)) {
                output.push({
                    type: TokenType.MacVar,
                    val: bucket,
                    ln, col
                });
            } else if (bucket === 'nil' || bucket === 'lack') {
                output.push({
                    type: bucket === 'nil' ? TokenType.Nil : TokenType.Lack,
                    val: bucket,
                    ln, col
                });
            } else {
                const toDot: string = lookBehindReg(code, /[^.]/, curPos - 1).join('');
                const dot: boolean = /^[?\\]+$|^$/g.test(toDot) && code[curPos - toDot.length - 1] === '.';
                if(dot && !ktypes.includes(bucket)) excLex("InexistentKtype", [bucket], ln, col - 1, /[^\s{\[\]]/);
                if(bucket.length > 0) output.push({
                    type: TokenType[dot ? "KtypeVal" : "Literal"],
                    val: bucket,
                    ln, col
                });
            }
            
            cadd(bucket.length);
            continue;
        } else if (numRegex.test(curToken)) {
            const bucket = lookAheadReg(code, numRegex, curPos, numRegexNext).join('');
            const [count, char] = output[output.length - 1] && output[output.length - 1].type === 'Hyphen' 
                                                            && code[curPos - 1] === '-' && (code[curPos - 2] && !/[a-z0-9]|['"\]\)]/i.test(code[curPos - 2]))
                                                            ? [1, '-'] : [0, ''];
            output.splice(output.length - count, count, {
                type: TokenType.Number,
                val: char + bucket,
                ln, col: col - count
            });

            cadd(bucket.length);
            continue;
        }
        
        if(match) continue;
        throw new Error(`Unknown input character: ${curToken.charCodeAt(0) + ` = '${curToken}'`} at "${code.slice(curPos - 10,curPos)}"`);
    }

    return output.filter(e => e.type !== 'Space');
}

export const lexed = Lexer(CODE.replace(/\r/g, ''));
console.dir(lexed, { depth: Infinity });

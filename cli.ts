async function runScript(
    script: string,
    args: string[],
): Promise<number> {
    const command = new Deno.Command("deno", {
        args: [
            "run",
            "--allow-read",
            "--allow-write",
            script,
            ...args,
        ],
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
    });

    const process = command.spawn();
    const { code } = await process.status;

    return code;
}

const [input, option] = Deno.args;
if (!input) {
    console.error("Usage: bytl <file> [l|p|c|e]");
    Deno.exit(1);
}

const ROOT = import.meta.dirname!;
const lexer = `${ROOT}/main/compiler/process/lexer.ts`;
const parser = `${ROOT}/main/compiler/process/parser.ts`;
const main = `${ROOT}/main/compiler/process/main.ts`;

let exitCode = 0;

switch (option) {
    case "l":
        exitCode = await runScript(lexer, [file]);
        break;

    case "p":
        exitCode = await runScript(parser, [file]);
        break;

    case "c":
    case "e":
        exitCode = await runScript(main, [file]);
        break;

    case undefined:
        exitCode = await runScript(main, [file]);

        if (exitCode === 0) {
            exitCode = await runScript(`out/${input}.ts`, []);
        }
        break;

    default:
        console.error(
            "Invalid option: use l, p, c, e, or no option.",
        );
        Deno.exit(1);
}

Deno.exit(exitCode);

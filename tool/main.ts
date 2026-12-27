import { run } from "./cli";

process.exitCode = run(process.argv.slice(2), { cwd: process.cwd(), now: new Date(), env: process.env, out: (s) => console.log(s) });

// A levél képének kockáit egy titkosított fájlba csomagolja: node pack-film.mjs <mappa> (kulcs: FILM_KEY, base64)
import { createCipheriv, randomBytes } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = process.argv[2];
const files = readdirSync(dir).filter((f) => f.endsWith(".jpg")).sort();
const parts = files.map((f) => readFileSync(`${dir}/${f}`));
let at = 0;
const index = Object.fromEntries(
  files.map((f, i) => [f.slice(0, -4), [(at += parts[i].length) - parts[i].length, parts[i].length]]),
);
const head = Buffer.from(JSON.stringify(index));
const size = Buffer.alloc(4);
size.writeUInt32BE(head.length);
const iv = randomBytes(12);
const c = createCipheriv("aes-256-gcm", Buffer.from(process.env.FILM_KEY, "base64"), iv);
const body = Buffer.concat([c.update(Buffer.concat([size, head, ...parts])), c.final()]);
writeFileSync("public/film.bin", Buffer.concat([iv, body, c.getAuthTag()]));

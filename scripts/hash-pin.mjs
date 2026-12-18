// Gera o hash de um PIN pra colar na tabela "lojas".
// Uso: npm run hash-pin -- 1234
import { randomBytes, scryptSync } from "node:crypto";

const pin = process.argv[2];
if (!pin || !/^\d{4,8}$/.test(pin)) {
  console.error("Informe um PIN de 4 a 8 dígitos. Ex: npm run hash-pin -- 1234");
  process.exit(1);
}
const salt = randomBytes(16).toString("hex");
const hash = scryptSync(pin, salt, 32).toString("hex");
console.log(`${salt}:${hash}`);

// Keys for this machine only, made fresh at every start: two tokens for the city's own server, a pair for browser push, and a made-up Google account that only the city's edge knows.
import { createHmac, generateKeyPairSync, randomUUID } from "node:crypto";
const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const token = (role) => { const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role, iss: "supabase-demo", iat: 1700000000, exp: 2100000000 })}`; return `${h}.${createHmac("sha256", process.env.CITY_SECRET).update(h).digest("base64url")}`; };
const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const pub = publicKey.export({ format: "jwk" }), priv = privateKey.export({ format: "jwk" });
const google = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" });
console.log(JSON.stringify({ anon: token("anon"), service: token("service_role"), run: randomUUID(),
  vapid_public: Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, "base64url"), Buffer.from(pub.y, "base64url")]).toString("base64url"), vapid_private: priv.d,
  google: JSON.stringify({ project_id: "goserve-city", client_email: "city@goserve.test", private_key: google }) }));

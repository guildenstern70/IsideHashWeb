# Iside Hash

<img src="/public/Screenshot.png" alt="Screenshot" width="500">

IsideHasher is a web application that computes the hash code of any file (or of a piece of text) using:

* MD5
* RIPEMD160
* SHA-2 (SHA-256)
* SHA-2 (SHA-512)
* SHA-3 (Keccak)
* SHA-3 (SHAKE)

[Use it live here](https://isidehash.netlify.app/)

## Development

Stack: Vite + React + TypeScript, with `hash-wasm` for hashing (client-side only).

```bash
npm install
npm run dev     # start dev server
npm run build   # production build into dist/
```

import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { imageUpload } from "../src/config/storage.js";
import { detectImageType } from "../src/controllers/uploadController.js";

function multipart(boundary, mime, bytes, field = "image", filename = "cover.png") {
  return Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`),
    bytes,
    Buffer.from(`\r\n--${boundary}--\r\n`)
  ]);
}
function runUpload(body, boundary = "test-boundary") {
  return new Promise((resolve, reject) => {
    const req = Readable.from([body]);
    req.headers = { "content-type": `multipart/form-data; boundary=${boundary}` };
    const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { resolve({ status: this.statusCode, data }); } };
    imageUpload.single("image")(req, res, (error) => error ? reject(error) : resolve({ status: 200, file: req.file }));
  });
}

test("detectImageType recognizes supported file signatures", () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0xff, 0xd9]);
  assert.equal(detectImageType(jpeg), "image/jpeg");
  const png = Buffer.alloc(24); Buffer.from([137,80,78,71,13,10,26,10]).copy(png); png.write("IHDR", 12); png.writeUInt32BE(2, 16); png.writeUInt32BE(2, 20);
  assert.equal(detectImageType(png), "image/png");
  const webp = Buffer.alloc(30); webp.write("RIFF", 0); webp.writeUInt32LE(22, 4); webp.write("WEBP", 8);
  assert.equal(detectImageType(webp), "image/webp");
  assert.equal(detectImageType(Buffer.from("not an image")), null);
});

test("multipart upload accepts a single image field", async () => {
  const png = Buffer.alloc(24); Buffer.from([137,80,78,71,13,10,26,10]).copy(png); png.write("IHDR", 12); png.writeUInt32BE(2, 16); png.writeUInt32BE(2, 20);
  const result = await runUpload(multipart("test-boundary", "image/png", png));
  assert.equal(result.status, 200);
  assert.equal(result.file.mimetype, "image/png");
  assert.deepEqual(result.file.buffer, png);
});

test("multipart upload rejects unexpected field names", async () => {
  const result = await runUpload(multipart("test-boundary", "image/png", Buffer.from("x"), "other"));
  assert.equal(result.status, 400);
});

test("upload controller rejects a MIME declaration that does not match the file signature", async () => {
  const { uploadImage } = await import("../src/controllers/uploadController.js");
  let status = 200;
  let payload;
  const res = { status(code) { status = code; return this; }, json(data) { payload = data; return this; } };
  await uploadImage({ file: { buffer: Buffer.from("not a PNG"), mimetype: "image/png", originalname: "fake.png", size: 9 } }, res);
  assert.equal(status, 400);
  assert.match(payload.message, /signature/i);
});

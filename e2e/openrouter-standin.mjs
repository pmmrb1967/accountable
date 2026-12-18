// A stand-in for OpenRouter, for the end-to-end tests (spec deployment.md, concern
// 32). The backend under test is pointed at it, so no test reaches OpenRouter (R83).
//
//   POST /api/v1/chat/completions  answers with the next scripted reply
//   POST /__script                 { replies: [...] } sets the replies to play back
//   GET  /__requests               the bodies of the completions asked for so far
//   POST /__reset                  forgets the script and the requests
//
// A reply is { message } (an assistant message, sent as the model's answer) or
// { status } (an error from OpenRouter). With nothing scripted it answers in text.
import { createServer } from "node:http";

const port = Number(process.env.STANDIN_PORT ?? 8190);
let replies = [];
let requests = [];

function send(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  let text = "";
  for await (const chunk of req) text += chunk;
  return text ? JSON.parse(text) : {};
}

function complete(res, body) {
  requests.push(body);
  const reply = replies.shift() ?? {
    message: { role: "assistant", content: "Nothing scripted." },
  };
  if (reply.status)
    return send(res, reply.status, { error: { code: reply.status } });
  return send(res, 200, { choices: [{ message: reply.message }] });
}

const server = createServer(async (req, res) => {
  const route = `${req.method} ${req.url}`;
  if (route === "POST /api/v1/chat/completions")
    return complete(res, await readJson(req));
  if (route === "POST /__script") {
    replies = (await readJson(req)).replies ?? [];
    return send(res, 200, { ok: true });
  }
  if (route === "GET /__requests") return send(res, 200, requests);
  if (route === "POST /__reset") {
    replies = [];
    requests = [];
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "not found" });
});

server.listen(port, "127.0.0.1");

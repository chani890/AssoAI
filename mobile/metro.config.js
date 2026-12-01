const { getDefaultConfig } = require("expo/metro-config");
const http = require("node:http"); // ✅ 수정

const config = getDefaultConfig(__dirname);
config.projectRoot = __dirname;
config.watchFolders = [];

// 인증과 조직 권한 검사는 기존 팀 채팅 API가 수행합니다. // ✅ 수정
config.server = { // ✅ 수정
  ...config.server, // ✅ 수정
  enhanceMiddleware: (middleware) => (req, res, next) => { // ✅ 수정
    const pathname = (req.url || "").split("?")[0]; // ✅ 수정
    if (!pathname.startsWith("/api/team-chat/")) return middleware(req, res, next); // ✅ 수정
    if (!/^Bearer \S+$/.test(req.headers.authorization || "")) { // ✅ 수정
      res.writeHead(401, { "Content-Type": "application/json" }); // ✅ 수정
      return res.end(JSON.stringify({ error: "로그인 세션이 필요합니다." })); // ✅ 수정
    } // ✅ 수정
    const proxy = http.request({ hostname: "127.0.0.1", port: 3001, path: req.url, method: req.method, headers: { ...req.headers, host: "127.0.0.1:3001" } }, (upstream) => { // ✅ 수정
      res.writeHead(upstream.statusCode || 502, upstream.headers); // ✅ 수정
      upstream.pipe(res); // ✅ 수정
    }); // ✅ 수정
    proxy.setTimeout(20000, () => proxy.destroy(new Error("API timeout"))); // ✅ 수정
    proxy.on("error", () => { // ✅ 수정
      if (!res.headersSent) res.writeHead(502, { "Content-Type": "application/json" }); // ✅ 수정
      res.end(JSON.stringify({ error: "팀 채팅 API 서버에 연결할 수 없습니다." })); // ✅ 수정
    }); // ✅ 수정
    req.on("aborted", () => proxy.destroy()); // ✅ 수정
    req.pipe(proxy); // ✅ 수정
  } // ✅ 수정
}; // ✅ 수정
module.exports = config;

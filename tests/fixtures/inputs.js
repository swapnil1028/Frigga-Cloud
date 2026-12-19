export const authFixtures = [
  {
    name: "valid register",
    body: { name: "Swapnil Koli", email: "swapnil@example.com", password: "Test@1234" },
    expectedStatus: 201,
    expectedCode: null
  },
  {
    name: "duplicate register",
    body: { name: "Swapnil Koli", email: "swapnil@example.com", password: "Test@1234" },
    expectedStatus: 409,
    expectedCode: "CONFLICT"
  },
  {
    name: "register short name",
    body: { name: "S", email: "swapnil@example.com", password: "Test@1234" },
    expectedStatus: 400,
    expectedCode: "VALIDATION_ERROR"
  },
  {
    name: "register invalid email",
    body: { name: "Swapnil", email: "not-an-email", password: "Test@1234" },
    expectedStatus: 400,
    expectedCode: "VALIDATION_ERROR"
  },
  {
    name: "register short password",
    body: { name: "Swapnil", email: "swapnil@example.com", password: "123" },
    expectedStatus: 400,
    expectedCode: "VALIDATION_ERROR"
  },
  {
    name: "register missing name",
    body: { email: "swapnil@example.com", password: "Test@1234" },
    expectedStatus: 400,
    expectedCode: "VALIDATION_ERROR"
  },
  {
    name: "login NoSQL injection email",
    body: { email: { $gt: "" }, password: "x" },
    expectedStatus: 400,
    expectedCode: "VALIDATION_ERROR"
  }
];

export const serviceFixtures = [
  { name: "Google", body: { name: "Google", url: "https://www.google.com", intervalMinutes: 1 }, mockStatus: 200, expectedStatus: 201, expectedCode: null },
  { name: "GitHub API", body: { name: "GitHub API", url: "https://api.github.com", method: "GET", intervalMinutes: 5, expectedStatus: 200 }, mockStatus: 200, expectedStatus: 201, expectedCode: null },
  { name: "Always 500", body: { name: "Always 500", url: "https://httpstat.us/500", intervalMinutes: 1 }, mockStatus: 500, expectedStatus: 201, expectedCode: null },
  { name: "Slow Endpoint", body: { name: "Slow Endpoint", url: "https://httpbin.org/delay/3", intervalMinutes: 1 }, mockStatus: 200, mockDelayMs: 2000, expectedStatus: 201, expectedCode: null },
  { name: "Expects 204", body: { name: "Expects 204", url: "https://httpbin.org/status/204", expectedStatus: 204, intervalMinutes: 1 }, mockStatus: 204, expectedStatus: 201, expectedCode: null },
  { name: "short name", body: { name: "A", url: "https://google.com" }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" },
  { name: "invalid URL", body: { name: "Bad URL", url: "google" }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" },
  { name: "FTP URL", body: { name: "FTP", url: "ftp://example.com" }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" },
  { name: "JavaScript URL", body: { name: "JS", url: "javascript:alert(1)" }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" },
  { name: "bad interval", body: { name: "Bad interval", url: "https://google.com", intervalMinutes: 3 }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" },
  { name: "bad status", body: { name: "Bad status", url: "https://google.com", expectedStatus: 700 }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" }
];

export const ssrfFixtures = [
  "http://localhost:5000",
  "http://127.0.0.1",
  "http://192.168.1.1",
  "http://169.254.169.254/latest/meta-data"
];

export const incidentStatusFixtures = [
  { name: "open to investigating", from: "open", body: { status: "investigating" }, expectedStatus: 200, expectedCode: null },
  { name: "investigating to resolved", from: "investigating", body: { status: "resolved" }, expectedStatus: 200, expectedCode: null },
  { name: "open to resolved", from: "open", body: { status: "resolved" }, expectedStatus: 200, expectedCode: null },
  { name: "resolved to open", from: "resolved", body: { status: "open" }, expectedStatus: 409, expectedCode: "CONFLICT" },
  { name: "resolved to investigating", from: "resolved", body: { status: "investigating" }, expectedStatus: 409, expectedCode: "CONFLICT" },
  { name: "invalid status name", from: "open", body: { status: "banana" }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" }
];

export const noteFixtures = [
  { name: "valid note", body: { message: "Restarted the web server, monitoring." }, expectedStatus: 201, expectedCode: null },
  { name: "empty note", body: { message: "" }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" },
  { name: "overlong note", body: { message: "x".repeat(501) }, expectedStatus: 400, expectedCode: "VALIDATION_ERROR" }
];

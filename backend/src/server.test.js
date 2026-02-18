const request = require('supertest');
const mongoose = require('mongoose');
const app = require('./app'); // Adjust if you export the app

describe("GET /health", () => {
  it("should return 200", async () => {
    const res = await request(app).get("/health");

    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe("ok");
  });
});

describe('POST /api/documents', () => {
  beforeAll(async () => {
    // Optionally connect to a test database
  });

  afterAll(async () => {
  });

  it('should create a new document', async () => {
    const docData = {
      name: 'Test Document',
      pages: [{ id: '1', name: 'Page 1', dataUrl: 'data:image/png;base64,...' }]
    };

    const res = await request(app)
      .post('/api/documents')
      .send(docData)
      .expect(201);

    expect(res.body).toHaveProperty('_id');
    expect(res.body.name).toBe(docData.name);
    expect(res.body.pages.length).toBe(1);
    expect(res.body.pages[0].name).toBe('Page 1');
  });
});
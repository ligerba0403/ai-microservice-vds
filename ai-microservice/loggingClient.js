const axios = require('axios');

const LOG_SERVICE_URL = process.env.LOG_SERVICE_URL || 'http://localhost:9000/log';
const MICROSERVICE_API_KEY = process.env.MICROSERVICE_API_KEY;

async function log(service, level, message, meta = {}) {
  try {
    await axios.post(
      LOG_SERVICE_URL,
      { service, level, message, meta },
      { headers: { 'x-api-key': MICROSERVICE_API_KEY } }
    );
  } catch (error) {
    console.error('Log gönderilemedi:', error.message);
  }
}

module.exports = { log };

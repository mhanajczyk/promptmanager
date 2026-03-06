const mariadb = require('mariadb');
const pool = mariadb.createPool({
  host: 'localhost',
  user: 'prompt_app',
  password: 'PromptApp2026!',
  database: 'prompt_manager',
  connectionLimit: 5,
  charset: 'utf8mb4'
});
module.exports = pool;

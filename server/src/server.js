const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const app = require('./app');

const port = Number(process.env.PORT || 4000);
const host = '0.0.0.0';

app.listen(port, host, () => {
  console.log(`Aurora Notes API listening on ${host}:${port}`);
});

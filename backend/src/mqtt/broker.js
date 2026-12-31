const { Aedes } = require('aedes');
const net = require('net');
const logger = require('../utils/logger');

let server = null;
let aedesInstance = null;

const startEmbeddedBroker = async (port = 1883) => {
  return new Promise(async (resolve) => {
    try {
      aedesInstance = await Aedes.createBroker();
      server = net.createServer(aedesInstance.handle.bind(aedesInstance));

      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          logger.info(`MQTT port ${port} is in use (external Mosquitto/MQTT broker active).`);
        } else {
          logger.warn(`MQTT embedded broker notice: ${err.message}`);
        }
        resolve(false);
      });

      server.listen(port, () => {
        logger.info(`✅ Embedded MQTT broker running on port ${port}`);
        resolve(true);
      });
    } catch (err) {
      logger.warn(`Could not start embedded MQTT broker: ${err.message}`);
      resolve(false);
    }
  });
};

module.exports = { startEmbeddedBroker };

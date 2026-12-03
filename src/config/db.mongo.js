const mongoose = require('mongoose');

function validateMongoEnvironment() {
  return process.env.MONGO_URI ? [] : ['MONGO_URI'];
}

async function connectMongo() {
  return mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || 5000)
  });
}

async function disconnectMongo() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

module.exports = { mongoose, connectMongo, disconnectMongo, validateMongoEnvironment };

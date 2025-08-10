// services/mock-backend/src/db/persist.js
const fse = require('fs-extra');
const path = require('path');
const { state } = require('./memory');

const dataDir = path.join(__dirname, '..', '..', 'data');

async function load(){
  await fse.ensureDir(dataDir);
  for (const key of ['users','stores','products','partners','orders','invites']){
    const fp = path.join(dataDir, key + '.json');
    if (await fse.pathExists(fp)){
      state[key] = await fse.readJSON(fp);
    } else {
      await fse.writeJSON(fp, state[key], { spaces: 2 });
    }
  }
}

async function save(key){
  const fp = path.join(dataDir, key + '.json');
  await fse.writeJSON(fp, state[key], { spaces: 2 });
}

module.exports = { load, save };

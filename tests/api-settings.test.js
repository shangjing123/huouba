import test from 'node:test';
import assert from 'node:assert/strict';
import {APISettingsStore, API_SETTINGS_KEY, normalizeAPISettings} from '../src/config/APISettingsStore.js';
function storage(){const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};}
const fixture={apiKey:'demo-key-not-a-secret',baseURL:'https://example.invalid/v1/',model:'example-model'};
test('API settings default to session storage and never require a key to play',()=>{
 const session=storage(),local=storage(),store=new APISettingsStore({session,local});
 assert.equal(store.read().apiKey,'');assert.equal(store.read().remember,false);
 store.save(fixture);assert.equal(local.getItem(API_SETTINGS_KEY),null);assert.equal(store.read().apiKey,fixture.apiKey);assert.equal(store.read().baseURL,'https://example.invalid/v1');
});
test('remembering and forgetting API settings remove the previous persistence copy',()=>{
 const session=storage(),local=storage(),store=new APISettingsStore({session,local});
 store.save(fixture,true);assert.equal(session.getItem(API_SETTINGS_KEY),null);assert.equal(store.read().remember,true);
 store.save({...fixture,model:'new-model'},false);assert.equal(local.getItem(API_SETTINGS_KEY),null);assert.equal(store.read().model,'new-model');
 store.clear();assert.equal(session.getItem(API_SETTINGS_KEY),null);assert.equal(local.getItem(API_SETTINGS_KEY),null);assert.equal(store.read().apiKey,'');
});
test('invalid API endpoints fail without replacing saved settings',()=>{
 const store=new APISettingsStore({session:storage(),local:storage()});store.save(fixture);
 for(const baseURL of ['javascript:alert(1)','http://remote.example/v1','https://user:pass@example.invalid','https://example.invalid?key=secret'])assert.throws(()=>store.save({...fixture,baseURL}));
 assert.equal(store.read().baseURL,'https://example.invalid/v1');assert.equal(normalizeAPISettings({...fixture,baseURL:'http://127.0.0.1:8080/v1'}).baseURL,'http://127.0.0.1:8080/v1');
});
test('broken or disabled browser storage does not break initial game loading',()=>{
 const session=storage();session.setItem(API_SETTINGS_KEY,'broken json');const store=new APISettingsStore({session});assert.equal(store.read().apiKey,'');
 assert.throws(()=>new APISettingsStore().save(fixture),/无法保存/);
});

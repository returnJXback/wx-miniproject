const D = require('better-sqlite3');
const db = new D('xiangqin.db');
const t = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('TABLES:');
t.forEach(function(r) {
  try {
    var c = db.prepare('SELECT COUNT(*) as n FROM [' + r.name + ']').get();
    console.log('  ' + r.name + ': ' + c.n + ' rows');
  } catch(e) { console.log('  ' + r.name + ': ERR'); }
});
console.log('USERS:');
var u = db.prepare('SELECT id,openid,nickName,gender,age,city,occupation,created_at FROM users ORDER BY id').all();
u.forEach(function(x) { console.log('  ' + JSON.stringify(x)); });
console.log('MESSAGES: ' + db.prepare('SELECT COUNT(*) as n FROM messages').get().n);
console.log('MATCHES: ' + db.prepare('SELECT COUNT(*) as n FROM matches').get().n);
console.log('MUTUAL: ' + db.prepare('SELECT COUNT(*) as n FROM mutual_matches').get().n);
db.close();

import mysql from "mysql2";

const connection = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "castellani",
    database: "fabrica"
});

connection.connect(err => {
    if (err) {
        console.error("❌ Erro ao conectar no MySQL:", err);
        return;
    }
    console.log("✅ Conexão com MySQL realizada com sucesso!");
});

connection.query("SELECT NOW() AS hora_atual", (err, results) => {
    if (err) {
        console.error("❌ Erro ao executar SELECT:", err);
        return;
    }

    console.log("🕒 Hora atual no MySQL:", results[0].hora_atual);

    process.exit();
});

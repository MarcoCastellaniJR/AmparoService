const fileManager = require('fs'); // File system module for file operations

const Servidor = "C:\Users\Castellani\Desktop\SERVIDOR"
const Empresas = "C:\Users\Castellani\Desktop\EMPRESAS"
const Processos = "C:\Users\Castellani\Desktop\PROCESSOS"


fileManager.readFile("arq.txt", (err, data) => {
    if (err) {
        console.log(err);
    }

    console.log(data.toString());
})
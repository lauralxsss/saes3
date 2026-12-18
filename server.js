const express = require('express');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const PORT = process.env.PORT || 3000;
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

require('./services/socket')(io);


app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/student', require('./routes/student'));
app.use('/api/student', require('./routes/orders'));
app.use('/api/student', require('./routes/portfolio'));
app.use('/api', require('./routes/divers'));
app.use('/api/market', require('./routes/market')(io));

app.get('/{*path}', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

server.listen(PORT, () => {
    console.log('🚀 TradeLab démarré');
    console.log(`🌐 http://localhost:${PORT}`);
});

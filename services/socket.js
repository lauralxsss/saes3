const state = require('./state');

module.exports = (io) => {
    io.on('connection', (socket) => {
        if (Object.keys(state.liveQuotes).length > 0) {
            socket.emit('market:update', state.liveQuotes);
        }

        socket.on('student_login', (participantId) => {
            state.connectedStudents[socket.id] = participantId;
            console.log(` Élève connecté (ID: ${participantId})`);
            io.emit('update_prof_dashboard');
        });

        socket.on('disconnect', () => {
            if (state.connectedStudents[socket.id]) {
                console.log(` Élève déconnecté (ID: ${state.connectedStudents[socket.id]})`);
                delete state.connectedStudents[socket.id];
                io.emit('update_prof_dashboard');
            }
        });
    });
};

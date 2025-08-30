const mongoose = require('mongoose')

const schema = new mongoose.Schema({
    question: { type: String },
    answer: { type: String },
    options: [{ type: String }],
    level: { type: String }
})

module.exports = mongoose.model('Word', schema)
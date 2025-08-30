const mongoose = require('mongoose')

const schema = new mongoose.Schema({
    title: { type: String },
    context: { type: String },
    fileurl: { type: String }
})

module.exports = mongoose.model('Audio', schema)
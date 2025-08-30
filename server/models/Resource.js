const mongoose = require('mongoose')

const schema = new mongoose.Schema({
    type: { type: String },
    intro: { type: String },
    link: { type: String }
})

module.exports = mongoose.model('Resource', schema)

module.exports = app => {
    const express = require('express')

    const bodyParser = require('body-parser');
    app.use(bodyParser.json());// 添加json解析
    app.use(bodyParser.urlencoded({ extended: false }));
    app.all('*', function (req, res, next) {
        res.header("Access-Control-Allow-Origin", req.headers.origin);
        res.header("Access-Control-Allow-Credentials", "true");
        res.header("Access-Control-Allow-Headers", "*");
        res.header("Access-Control-Allow-Methods", "PUT,POST,GET,DELETE,OPTIONS");
        res.header("X-Powered-By", ' 3.2.1');
        if (req.method == "OPTIONS") res.send(200);
        else next();
    });

    const router = express.Router()
    const Category = require('../../models/Category')
    const Article = require('../../models/Article')
    const Teacher = require('../../models/Teacher')
    const Student = require('../../models/Student')
    const Slider = require('../../models/Slider')
    const Word = require('../../models/Word')
    const Resource = require('../../models/Resource')
    const Audio = require('../../models/Audio')


    // 教师推荐
    router.get('/teachers/list', async (req, res) => {
        const parent = await Category.findOne({
            name: "教师推荐"
        })
        const teachers = await Category.aggregate([
            { $match: { parent: parent._id } },
            {
                $lookup: {
                    from: 'teachers',
                    localField: "_id",
                    foreignField: "categories",
                    as: "teachersList"
                }
            },
        ])
        teachers.map((tutor) => {
            tutor.teachersList.map((tutor) => {
                tutor.categoryName = [tutor.categories];
                return tutor;
            })
        })
        res.send(teachers)
    })

    // 阅读美文
    router.get('/articles/list', async (req, res) => {
        const parent = await Category.findOne({
            name: "阅读美文"
        })
        const categories = await Category.aggregate([
            { $match: { parent: parent._id } },
            {
                $lookup: {
                    from: 'articles',
                    localField: "_id",
                    foreignField: "category",
                    as: "articlesList"
                }
            },

        ])
        // 将类别放到文章数组上
        categories.map((category) => {
            category.articlesList.map((article) => {
                article.categoryName = category.name;
                return article;
            })
        })
        res.send(categories)
    })
    app.use('/web/api', router)

    // 文章细节
    router.get('/article/:id', async (req, res) => {
        const data = await Article.findById(req.params.id).lean()
        data.related = await Article.find().where({
            category: { $in: [data.category] }
        })
        res.send(data)
    })
    // 教师主页
    router.get('/teacher/:id', async (req, res) => {
        const data = await Teacher.findById(req.params.id).populate('course').lean()
        res.send(data)
    })
    // redis
    const Redis = require('ioredis');
    const redis = new Redis();
    // 获取轮播图
    app.get('/web/api/slider', async (req, res) => {
        let slider;
        const redisKey = 'slider:1';

        // 首先尝试从 Redis 获取数据
        const cacheResult = await redis.get(redisKey);
        if (cacheResult) {
            slider = JSON.parse(cacheResult);
        } else {
            slider = await Slider.findOne({ name: "轮播图1" })

            // 如果 Redis 中没有数据，则将从数据库获取的数据存储到 Redis 中
            await redis.set(redisKey, JSON.stringify(slider), 'EX', 60 * 60);  // 缓存1小时
        }

        res.send(slider.slides)
    })
    /* app.get('/web/api/slider', async (req, res) => {
        const slider = await Slider.findOne({
            name: "轮播图1"
        })
        //console.log(slider.slides)
        res.send(slider.slides)

    }) */
    const initAPI = require('../../plugins/gpt');

    // 口语练习
    app.post('/web/api/speak', async (req, res) => {
        try {
            const { transcript, user } = req.body;
            if (!transcript) {
                return res.status(400).json({ error: 'Message is required' });
            }
            const api = await initAPI(); // 获取初始化后的api对象
            res.setHeader('Content-Type', 'text/plain'); // 设置响应头为纯文本
            await api.sendMessage(transcript, {
                // 流式
                onProgress: (partialResponse) => {
                    res.write(partialResponse.text + '\n');
                    //console.log(partialResponse.text) // 使用res.write()进行流式输出
                },
                systemMessage: `I will give you a sentence that the student talk to you, 
                and the student's name is ${user.username}, 
                and he/her is preparing for ${user.prepare}, 
                and his/her native language is ${user.language}, 
                please answer the students refer to these information.
                important: answer the score ?/9 first, and then give some advice or modification(30-70 words)`
            }); // 调用sendMessage方法
            res.end(); // 结束流式输出
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });
    // 写作测试
    app.post('/web/api/gptMsg', async (req, res) => {
        try {
            const { essay, selectedPrompt } = req.body;
            // console.log(essay)
            if (!essay) {
                return res.status(400).json({ error: 'Message is required' });
            }
            const api = await initAPI(); // 获取初始化后的api对象
            const response = await api.sendMessage(essay, {
                // 流式
                // onProgress: (partialResponse) => console.log(partialResponse.text),
                timeoutMs: 2 * 60 * 1000,
                systemMessage: `Play that you are an English Writing Teacher for ${selectedPrompt},  give the score ?/9 first, and give some advice or modification`
            }); // 调用sendMessage方法
            //console.log(response.text);
            res.send(response.text);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });
    // 文章总结           流式输出
    app.post('/web/api/summarize', async (req, res) => {
        try {
            const { title, detail } = req.body;
            const api = await initAPI(); // 获取初始化后的api对象
            if (!title) {
                return res.status(400).json({ error: 'Message is required' });
            }

            res.setHeader('Content-Type', 'text/plain'); // 设置响应头为纯文本
            const response = await api.sendMessage(detail, {
                // 流式
                onProgress: (partialResponse) => {
                    res.write(partialResponse.text + '\n');
                    //console.log(partialResponse.text) // 使用res.write()进行流式输出
                },
                systemMessage: `I will give you an article, here is the title: ${title}. Help me summarize it in 50-100 words`
            }); // 调用sendMessage方法
            res.end(); // 结束流式输出
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });
    /*     app.post('/web/api/summarize', async (req, res) => {
            try {
                const { title, detail } = req.body;
                const api = await initAPI(); // 获取初始化后的api对象
                if (!title) {
                    return res.status(400).json({ error: 'Message is required' });
                }
                const response = await api.sendMessage(detail, {
                    // 流式
                    onProgress: (partialResponse) => console.log(partialResponse.text),
                    timeoutMs: 2 * 60 * 1000,
                    systemMessage: `I will give you an article, here is the title: ${title}. Help me summarize it in 50-150 words`
                }); // 调用sendMessage方法
                //console.log(response.text);
                res.send(response.text);
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        }); */




    // 生词精选
    app.post('/web/api/vocabulary', async (req, res) => {
        try {
            const { detail, userInfo } = req.body;
            const api = await initAPI(); // 获取初始化后的api对象
            const response = await api.sendMessage(detail, {
                // 流式
                // onProgress: (partialResponse) => console.log(partialResponse.text),
                //timeoutMs: 2 * 60 * 1000,
                systemMessage: `I will give you an article, and here is the user info: ${userInfo}, 
                refer to this,help me choose 6-10 excellent words or phrases(not too long) for English learning, 
                please give me as 1.xxx--translation in ${userInfo.language} ...`
            }); // 调用sendMessage方法
            //console.log(response.text);
            res.send(response.text);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });
    // 用户信息获取
    /*  app.post('/web/api/userinfo', async (req, res) => {
         try {
             // 从请求体中获取前端传递的用户名
             const username = req.body.username;
             // console.log(req.body.username)
             // 在数据库中查找用户信息
             const userInfo = await Student.findOne({ username });
 
             if (userInfo) {
                 // 如果找到用户信息，返回给前端
                 res.status(200).json(userInfo);
                 //console.log(userInfo)
             } else {
                 // 如果未找到用户信息，返回错误状态码
                 res.status(404).json({ error: 'User not found' });
             }
         } catch (error) {
             console.error(error);
             res.status(500).json({ error: 'Internal server error' });
         }
     }); */
    //教师推荐
    app.post('/web/api/recommend', async (req, res) => {
        try {
            const { user, teachers } = req.body;
            const api = await initAPI(); // 获取初始化后的api对象
            // 使用redis避免重复请求，请求过了直接从redis拿
            const redisKey = `recommend:${user.username}`;

            // Try fetching from Redis first
            let response = await redis.get(redisKey);
            if (response) {
                response = JSON.parse(response);
            } else {
                const needInfo = teachers[0].teachersList.map(teacher => ({
                    name: teacher.name,
                    languages: teacher.languages,
                    ad: teacher.ad
                }));

                const teacherInfoString = needInfo.map(teacher => {
                    const highRatedLanguages = Object.keys(teacher.languages).filter(key => teacher.languages[key] >= 3).map(key => `${key}: ${teacher.languages[key]}`).join(', ');
                    return `Name is ${teacher.name}, good at ${highRatedLanguages}, ad is "${teacher.ad}"`;
                }).join('\n');

                const filteredUserInfo = {
                    username: user.username,
                    language: user.language,
                    prepare: user.prepare,
                    level: user.level.toString() + '/9'
                };

                const UserInfoString = JSON.stringify(filteredUserInfo);

                response = await api.sendMessage(UserInfoString, {
                    timeoutMs: 2 * 60 * 1000,
                    systemMessage: `I will give you the user info, and here is an array with the teacher info: ${teacherInfoString}, 
                refer to this, recommend teacher with his/her name, answer me as: teacher's name : teacher's ad`
                });

                // If data is not present in Redis, store the API response in Redis
                await redis.set(redisKey, JSON.stringify(response), 'EX', 5 * 60);
            }

            res.send(response.text);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });

    // 注册
    app.post('/web/api/register', async (req, res) => {
        try {
            // 从请求体中获取注册信息
            const { registerUsername, registerPassword, nativeLanguage, exam } = req.body;

            // 创建新的 Student 实例
            const newStudent = new Student({
                username: registerUsername,
                password: registerPassword,
                language: nativeLanguage,
                prepare: exam,
                level: 5
            });

            // 保存到数据库
            await newStudent.save();
            res.status(201).json({ message: '注册成功' });
        } catch (error) {
            console.error(error);
            // 返回错误响应
            res.status(500).json({ message: '注册失败' });
        }
    })
    // 登录
    app.post('/web/api/login', async (req, res) => {
        const { username, password } = req.body;
        const Student = require('../../models/Student')
        // 找数据库中存的用户
        const user = await Student.findOne({
            username
        }).select('+password')
        if (!user) {
            return res.status(404).send({
                message: "Student not found",
            })
        }
        // 校验密码
        const bcrypt = require('bcryptjs');
        if (!bcrypt.compareSync(password, user.password)) {
            return res.status(401).send({
                message: "Invalid password",
            });
        }

        // 返回token
        const jwt = require('jsonwebtoken')
        const token = jwt.sign({ UserId: user._id }, 'fskajgjasdkh')
        res.send({ token })
    })
    // 更新水平
    app.post('/web/api/level', async (req, res) => {
        const { level, username } = req.body
        const user = await Student.findOne({
            username
        })
        if (user) {
            // 找到对应的用户后，更新 level 字段
            user.level = level;
            await user.save();
            res.status(200).json({ message: 'Level updated successfully' });
        } else {
            res.status(404).json({ message: 'User not found' });
        }
    })

    // 验证并解析 token
    const verifyToken = (token) => {
        try {
            const jwt = require('jsonwebtoken')
            const decoded = jwt.verify(token, 'fskajgjasdkh');
            return decoded; // 包含用户信息的对象
        } catch (error) {
            return null; // 验证失败
        }
    };

    // 找用户信息
    app.get('/web/api/user', async (req, res) => {
        if (req.headers.authorization) {
            const token = req.headers.authorization.split(' ')[1] || "";
            let decodedToken;
            try {
                decodedToken = verifyToken(token);
                //console.log('Decoded token:', decodedToken);
            } catch (error) {
                console.error('Error decoding token:', error);
            }

            if (decodedToken) {
                const userid = decodedToken.UserId; // 获取用户名等信息
                const user = await Student.findById(userid)
                res.status(200).json(user);
            } else {
                res.status(401).json({ message: 'Unauthorized' });
            }
        }
    });

    // 生成题目
    app.post('/web/api/word', async (req, res) => {
        try {
            const user = req.body;
            const api = await initAPI(); // 获取初始化后的api对象
            const needInfo = {
                prepare: user.prepare,
                level: user.level
            }
            const UserInfoString = `I'm preparing for ${needInfo.prepare}, and my level is ${needInfo.level}`
            const response = await api.sendMessage(UserInfoString, {
                // 流式
                // onProgress: (partialResponse) => console.log(partialResponse.text),
                //timeoutMs: 2 * 60 * 1000,
                systemMessage: `I will give you student's preparing test and his/her level.  
                level < 5 means easy, 5-7 means normal, >7 means hard, refer to this, generate corresponding synonym
                questions, questions should return like this "{question: "happy" ,answer: "joyful" ,options: ["joyful", "sad", "angry", "tired"],level: "easy" }"
                !important : Remember only return me the json and set a random seed to your generation to avoid repeating questions, and put answers in different positions`
            }); // 调用sendMessage方法
            const { question, answer, options, level } = JSON.parse(response.text)
            //console.log(response.text)
            //console.log(question);
            const newWord = new Word({
                question,
                answer,
                options,
                level
            });
            await newWord.save();
            res.send(response.text);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    })
    // 获取题目
    app.post('/web/api/quiz', async (req, res) => {
        let level = req.body
        const value = Object.keys(level)[0]
        if (value < 5) {
            level = 'easy';
        }
        else if (value >= 5 && value <= 7) {
            level = 'normal';
        } else {
            level = 'hard';
        }
        const word = await Word.find({ level }).limit(3)
        //console.log(word)
        res.send(word)
    })
    // 加题目
    let limit = 4
    app.post('/web/api/add', async (req, res) => {
        let level = req.body
        const value = Object.keys(level)[0]
        if (value < 5) {
            level = 'easy';
        }
        else if (value >= 5 && value <= 7) {
            level = 'normal';
        } else {
            level = 'hard';
        }
        const word = await Word.find({ level }).limit(limit)
        limit = limit + 1;
        //console.log(word)
        res.send(word)
    })
    // 获取资源
    app.get('/web/api/resource', async (req, res) => {
        const resource = await Resource.find({})
        res.send(resource)
    })
    // 获取听力音频
    app.get('/web/api/audio', async (req, res) => {
        const audio = await Audio.find({})
        res.send(audio)
    })
    // 批改听力总结
    app.post('/web/api/audio', async (req, res) => {
        try {
            const { answer, context } = req.body;
            const api = await initAPI(); // 获取初始化后的api对象
            const response = await api.sendMessage(answer, {
                // 流式
                // onProgress: (partialResponse) => console.log(partialResponse.text),
                //timeoutMs: 2 * 60 * 1000,
                systemMessage: `I will give you an listening test summarized by a student, and here is the correct context: ${context}, 
                refer to this,help me give the score of the student's summary and comment for it.
                please give the score ?/9 first, then give short comment`
            }); // 调用sendMessage方法
            //console.log(response.text);
            res.send(response.text);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    });
}
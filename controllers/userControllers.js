const User=require('../models/userModel');
const bcrypt=require('bcryptjs');

//display register page
exports.getRegisterPage=(req,res)=>{
    res.render('register',{error:null}
    );
}

//register new user
exports.postRegister = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).render('register', {
                error: 'All fields are required'
            });
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(400).render('register', {
                error: 'Email already registered'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await User.create({
            name,
            email,
            password: hashedPassword
        });

        res.redirect('/login');

    } catch (error) {
        console.error('Registration Error:', error);

        res.status(500).render('register', {
            error: 'Something went wrong. Please try again.'
        });
    }
};

//display login page
exports.getLogin=(req,res)=>{
    res.render('login',{error:null,email:''});
};

//login user
exports.postLogin=async(req,res)=>{
    try{
        const email=String(req.body.email || '').trim().toLowerCase();
        const password=String(req.body.password || '');

        if(!email || !password){
            return res.status(400).render('login',{
                error:'Enter your email and password.',
                email
            });
        }

        const user=await User.findOne({email});

        if(!user || !(await bcrypt.compare(password,user.password))){
            return res.status(401).render('login',{
                error:'Email or password is incorrect.',
                email
            });
        }

        req.session.regenerate((err)=>{
            if(err){
                console.error('Session regeneration error:',err);
                return res.status(500).render('login',{
                    error:'Unable to sign in right now. Please try again.',
                    email
                });
            }

            req.session.userId=String(user._id);
            req.session.userName=user.name;
            req.session.save((err)=>{
                if(err){
                    console.error('Session save error:',err);
                    return res.status(500).render('login',{
                        error:'Unable to sign in right now. Please try again.',
                        email
                    });
                }
                return res.redirect('/');
            })
        })
    }catch(error){
        console.error('Login Error:',error);
        return res.status(500).render('login',{
            error:'Something went wrong. Please try again.',
            email:String(req.body.email || '').trim().toLowerCase()
        });
    }
}

//logout user
exports.logout=async(req,res)=>{
    req.session.destroy((err)=>{
        if(err){
            return res.status(500).send("Unable to log out right now");
        }
        res.clearCookie('connect.sid');
        return res.redirect('/login');
    })
}
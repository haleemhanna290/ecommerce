const User=require('../models/userModel');
const isAdmin=async(req,res,next)=>{
    try{
        const userId=req.session.userId;
        if(!userId){
            return res.redirect('/login')
        }
       
        const user=await User.findById(userId);
        if(!user || user.role !=='admin'){
            return res.status(403).send('access is denied,admin only')
        }
        next();

    }catch(error){
        console.error('admin middleware error',error);
        res.status(500).send('server error')
    }
}
module.exports=isAdmin;
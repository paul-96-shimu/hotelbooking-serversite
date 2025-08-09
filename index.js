const express = require('express')
const app = express()
const port = process.env.PORT || 3000

const admin = require("firebase-admin");

const serviceAccount = require("./hotelbookingfirebasetoken.json");
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');



require('dotenv').config()

const cors = require('cors')

// 




const allowedOrigins = [
    'http://localhost:5173',
    'https://hotel-booking-client.vercel.app',

   'https://idyllic-llama-cbf94f.netlify.app'

];

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));






app.use(express.json())

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.rhmlrci.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});



admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});


const verifyFirebaseToken = async (req, res, next) => {

    const authHeader = req.headers?.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).send({ message: 'Unauthorized: No token provided' });
    }
    const token = authHeader.split(' ')[1];


    try {
        const decoded = await admin.auth().verifyIdToken(token);
        console.log('decoded token', decoded)
        req.decoded = decoded;
        next();

    }
    catch (error) {
        return res.status(401).send({ message: 'Unauthorized: No token provided' });
    }
    // console.log('token in the middle wear', token)


}


const verifyEmailToken = (req, res, next) => {

    if (req.query.email !== req.decoded.email) {
        res.status(403).send({ message: 'forbidden access' })
    }

    next();
}

async function run() {
    try {
        // Connect the client to the server	(optional starting in v4.7)
        // await client.connect();

        const hotelBookingCollection = client.db('hotelBooking').collection('hotel');
        const bookingCollection = client.db('Booking').collection('bookingdata');
        const reviewCollection = client.db('review').collection('reviewdata');

        // Hotel bokking api show with rooms route

        // app.get('/hotel', async (req, res) => {
        //     const cursor = hotelBookingCollection.find();
        //     const result = await cursor.toArray();
        //     res.send(result);
        // })



        // price filltering api


        app.get('/hotel', async (req, res) => {
            const min = parseFloat(req.query.min) || 0;
            const max = parseFloat(req.query.max) || 99999;

            const filter = {
                price: {
                    $gte: min,
                    $lte: max
                }
            };

            const rooms = await hotelBookingCollection.find(filter).toArray();
            res.send(rooms);
        });








        app.get('/hotel/:id', async (req, res) => {
            const id = req.params.id
            const query = { _id: new ObjectId(id) }
            const result = await hotelBookingCollection.findOne(query);
            res.send(result)
        })


        // hotel booking api show with modal

        app.post('/bookings', async (req, res) => {
            const booking = req.body;
            console.log(booking)
            const result = await bookingCollection.insertOne(booking);

            // Update the room as unavailable
            await hotelBookingCollection.updateOne(
                { _id: new ObjectId(booking.roomId) },
                { $set: { isAvailable: false } }
            );


            res.send(result);
        });


        // email with get

        app.get('/bookings', verifyFirebaseToken, verifyEmailToken, async (req, res) => {
            const email = req.query.email;

            // if (email != req.decoded.email) {
            //     return res.status(403).message({ message: 'forbidden access' })
            // }

            const query = {
                userEmail: email
            };
            const result = await bookingCollection.find(query).toArray();
            console.log("Query result:", result);
            res.send(result);
        });







        // updated api
        app.patch('/bookings/:id', async (req, res) => {
            const id = req.params.id;
            const updatedData = req.body;
            const filter = { _id: new ObjectId(id) };
            const updateDoc = {
                $set: updatedData,
            };
            const result = await bookingCollection.updateOne(filter, updateDoc);
            res.send(result);
        })







        // cancle related worke api



        app.delete('/bookings/:id', async (req, res) => {
            const id = req.params.id;

            const booking = await bookingCollection.findOne({ _id: new ObjectId(id) });

            const result = await bookingCollection.deleteOne({ _id: new ObjectId(id) });

            if (booking?.roomId) {
                await hotelBookingCollection.updateOne(
                    { _id: new ObjectId(booking.roomId) },
                    { $set: { isAvailable: true } }
                );
            }

            res.send(result);
        });







        // review api

        app.post('/reviews', async (req, res) => {
            const review = req.body;

            const result = await reviewCollection.insertOne(review);
            res.send(result);
        });


        app.get('/reviews', async (req, res) => {
            try {
                const { roomId } = req.query;

                if (!roomId) {
                    return res.status(400).json({ error: "roomId is required" });
                }


                const reviews = await reviewCollection
                    .find({ roomId: roomId })
                    .sort({ timestamp: -1 })
                    .toArray();

                res.json(reviews);
            } catch (err) {
                console.error("Error fetching reviews:", err);
                res.status(500).json({ error: "Internal Server Error" });
            }
        });


        // home page api
        app.get('/reviews/home', async (req, res) => {
            try {
                const { sort, limit } = req.query;

                const sortOrder = sort === 'asc' ? 1 : -1;
                const limitNumber = parseInt(limit) || 5;

                const reviews = await reviewCollection
                    .find({})
                    .sort({ timestamp: sortOrder })
                    .limit(limitNumber)
                    .toArray();

                res.json(reviews);
            } catch (err) {
                console.error("Error fetching reviews:", err);
                res.status(500).json({ error: "Internal Server Error" });
            }
        });












        // Send a ping to confirm a successful connection
        await client.db("admin").command({ ping: 1 });
        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir);


app.get('/', (req, res) => {
    res.send('Hotel booking server site')
})

app.listen(port, () => {
    console.log(`Hotel booking ${port}`)

})



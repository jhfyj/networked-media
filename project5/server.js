const express = require('express');
const multer = require('multer');
const nedb = require('@seald-io/nedb');
const nunjucks = require('nunjucks');
const bcrypt = require('bcrypt');
const expressSession = require('express-session');
const nedbSession = require('nedb-promises-session-store');

const app = express();
const upload = multer({
	dest: 'public/uploads'
});
const database = new nedb({
	filename: 'database.db',
	autoload: true
});
// adding user database
const userdb = new nedb({
	filename: 'userdb.db',
	autoload: true
});
nunjucks.configure('views', {
	autoescape: true,
	express: app,
	noCache: true
});
// adding sessions
const nedbSessionInit = nedbSession({
	connect: expressSession,
	filename: 'sessions.txt'
});

app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.set('view engine', 'njk');
// middleware for session
app.use(
	expressSession({
		store: nedbSessionInit,
		cookie: {
			maxAge: 1000 * 60 * 60 * 24 * 365
		},
		secret: 'supersecret12345'
	})
);

const ONE_DAY = 1000 * 60 * 60 * 24;
const SEVEN_DAYS = ONE_DAY * 7;
const HOURS_OFFSET = 0;

function formatDate(timestamp) {
	let date = new Date(timestamp);
	return date.getMonth() + 1 + '/' + date.getDate();
}

app.get('/theCurrent/the-current', (req, res) => {
	let query = {
		username: req.session.loggedInUser
	};
	database.find(query, (error, retrievedData) => {
		let entriesStillOnPage = [];
		let entriesThatFaded = [];
		let newestEntry = null;
		let newestFeeling = null;
		let newestPhoto = null;
		let aPhotoIsShowing = false;

		for (let i = 0; i < retrievedData.length; i++) {
			let oneEntry = retrievedData[i];
			oneEntry.date = formatDate(oneEntry.timestamp);

			let timePassed = Date.now() - oneEntry.timestamp;

			if (timePassed >= SEVEN_DAYS) {
				entriesThatFaded.push(oneEntry);
			} else {
				oneEntry.daysOld = Math.floor(timePassed / ONE_DAY);

				entriesStillOnPage.push(oneEntry);

				if (oneEntry.photo) {
					aPhotoIsShowing = true;
				}
			}

			if (newestEntry == null || oneEntry.timestamp > newestEntry.timestamp) {
				newestEntry = oneEntry;
			}
			if (oneEntry.photo) {
				if (newestPhoto == null || oneEntry.timestamp > newestPhoto.timestamp) {
					newestPhoto = oneEntry;
				}
			}
			if (oneEntry.feeling != '') {
				if (newestFeeling == null || oneEntry.timestamp > newestFeeling.timestamp) {
					newestFeeling = oneEntry;
				}
			}
		}

		let lastUpdated = '-';
		if (newestEntry != null) {
			lastUpdated = newestEntry.date;
		}

		res.render('theCurrent.njk', {
			entriesStillOnPage: entriesStillOnPage,
			entriesThatFaded: entriesThatFaded,
			newestFeeling: newestFeeling,
			newestPhoto: newestPhoto,
			aPhotoIsShowing: aPhotoIsShowing,
			lastUpdated: lastUpdated,
			entry: req.query.entry,
			loggedIn: req.session.loggedInUser
		});
	});
});

app.get('/theCurrent/about', (req, res) => {
	res.render('about.njk', { loggedIn: req.session.loggedInUser });
});

app.post('/theCurrent/update', upload.single('photo'), (req, res) => {
	if (req.file == null || req.body.feeling == '') {
		res.redirect('/theCurrent/the-current?entry=missing');
	} else {
		// the req.body is the data sent from the form
		let dataToBeAdded = {
			feeling: req.body.feeling,
			timestamp: Date.now(),
			username: req.session.loggedInUser
		};

		// if there is a file uploaded, store its file name and location inside our object
		if (req.file) {
			dataToBeAdded.photo = '/uploads/' + req.file.filename;
		}

		database.insert(dataToBeAdded, (error, newData) => {
			if (error) {
				console.log(error);
				res.send('error, data was not added');
			} else {
				console.log(newData);
				res.redirect('/theCurrent/the-current');
			}
		});
	}
});

app.get('/theCurrent', (req, res) => {
	res.render('Home.njk');
});

app.post('/theCurrent/register', (req, res) => {
	// use bcrypt to encrypt the password
	let encryptedPassword = bcrypt.hashSync(req.body.pass, 10);

	let userToBeAdded = {
		username: req.body.username,
		password: encryptedPassword
	};

	userdb.insert(userToBeAdded, (err, insertedUser) => {
		res.redirect('/theCurrent/login');
	});
});

app.get('/theCurrent/login', (req, res) => {
	res.render('login.njk');
});

// add logout by deleting the user from the session
app.get('/theCurrent/logout', (req, res) => {
	delete req.session.loggedInUser;
	delete req.session._id;
	res.redirect('/theCurrent/login');
});

app.post('/theCurrent/authenticate', (req, res) => {
	let searchedUser = {
		username: req.body.username
	};

	userdb.findOne(searchedUser, (err, foundUser) => {
		if (foundUser == null || err) {
			res.redirect('/theCurrent/login?username=not-found');
		} else {
			let checkPassword = bcrypt.compareSync(req.body.pass, foundUser.password);
			if (checkPassword) {
				// added sessions
				let session = req.session;
				session.loggedInUser = foundUser.username;
				session._id = foundUser._id;
				res.redirect('/theCurrent/the-current');
			} else {
				res.redirect('/theCurrent/login?password=invalid');
			}
		}
	});
});

app.listen(6006, () => {
	console.log(`http://localhost:6006/theCurrent`);
});

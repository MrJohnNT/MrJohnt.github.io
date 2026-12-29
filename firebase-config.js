// Use the Firebase compatibility SDK loaded by all three pages.
const firebaseConfig = {
  apiKey: "AIzaSyB9GzMN_Vo-tK63VCoYduNCvlsc9nEoDWs",
  authDomain: "classes-ee121.firebaseapp.com",
  databaseURL: "https://classes-ee121-default-rtdb.firebaseio.com",
  projectId: "classes-ee121",
  storageBucket: "classes-ee121.firebasestorage.app",
  messagingSenderId: "1064369275188",
  appId: "1:1064369275188:web:0bfab8a58cdf2dbd612561"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

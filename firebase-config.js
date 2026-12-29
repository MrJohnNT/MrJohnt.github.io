// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyB9GzMN_Vo-tK63VCoYduNCvlsc9nEoDWs",
  authDomain: "classes-ee121.firebaseapp.com",
  databaseURL: "https://classes-ee121-default-rtdb.firebaseio.com",
  projectId: "classes-ee121",
  storageBucket: "classes-ee121.firebasestorage.app",
  messagingSenderId: "1064369275188",
  appId: "1:1064369275188:web:0bfab8a58cdf2dbd612561"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const firebaseConfig = {
  // Paste your exact copied keys here
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

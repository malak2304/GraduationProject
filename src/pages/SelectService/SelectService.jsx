import React from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/logo.png';
import bgImg from '../../assets/signuplogin_bg.jpeg';

export default function SelectService() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen w-full relative flex flex-col items-center justify-center overflow-hidden bg-black">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <img
          src={bgImg}
          alt="Background"
          className="w-full h-full object-cover blur-[2px] scale-110 opacity-70"
        />
        <div className="absolute inset-0 bg-black/30"></div>
      </div>

      <div className="z-10 flex flex-col items-center w-full px-6">
        {/* Logo */}
        <div className="mb-2">
            <img src={logo} alt="Sawah Logo" className="h-48 object-contain" />
        </div>
        
        {/* Title */}
        <h1 className="text-xl md:text-2xl font-medium text-white mb-6 tracking-wider">Welcome To Egypt</h1>

        {/* Card */}
        <div className="w-full max-w-[500px] bg-gradient-to-b from-[#965C3F]/40 via-white/10 to-[#4B698B]/40 backdrop-blur-md border border-white/20 rounded-3xl p-8 shadow-2xl flex flex-col items-center">
          <h2 className="text-2xl font-semibold text-white mb-8 text-center">Select a Service</h2>

          <div className="w-full flex flex-col gap-4">
            {/* Tour Guide Button */}
            <button 
              className="w-full bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl py-4 px-6 flex items-center gap-4 transition-all duration-300 hover:scale-[1.02]"
              onClick={() => {
                localStorage.setItem('providerService', 'GUIDE');
                navigate('/provider-verification');
              }}
            >
              <div className="w-8 flex justify-center">
                <i className="fa-regular fa-compass text-2xl text-white"></i>
              </div>
              <span className="text-white text-lg font-medium">Continue as Tour Guide</span>
            </button>

            {/* Driver Button */}
            <button 
              className="w-full bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl py-4 px-6 flex items-center gap-4 transition-all duration-300 hover:scale-[1.02]"
              onClick={() => {
                localStorage.setItem('providerService', 'DRIVER');
                navigate('/provider-verification');
              }}
            >
              <div className="w-8 flex justify-center">
                <i className="fa-solid fa-car text-2xl text-white"></i>
              </div>
              <span className="text-white text-lg font-medium">Continue as a Driver</span>
            </button>

            {/* Translator Button */}
            <button 
              className="w-full bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl py-4 px-6 flex items-center gap-4 transition-all duration-300 hover:scale-[1.02]"
              onClick={() => {
                localStorage.setItem('providerService', 'TRANSLATOR');
                navigate('/provider-verification');
              }}
            >
              <div className="w-8 flex justify-center">
                <i className="fa-solid fa-language text-2xl text-white"></i>
              </div>
              <span className="text-white text-lg font-medium">Continue as a Translator</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

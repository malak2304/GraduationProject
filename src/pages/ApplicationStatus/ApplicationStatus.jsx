import React from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/logo.png';
import bgImg from '../../assets/signuplogin_bg.jpeg';

export default function ApplicationStatus() {
  const navigate = useNavigate();
  const status = localStorage.getItem('providerStatus') || 'PENDING';
  const rejectionReason = localStorage.getItem('rejectionReason');

  const isRejected = status === 'REJECTED';
  const isApproved = status === 'APPROVED' || status === 'ACCEPTED';

  const handleAction = () => {
    if (isApproved) {
      navigate('/provider/home');
    } else {
      localStorage.removeItem('token');
      localStorage.removeItem('providerStatus');
      localStorage.removeItem('rejectionReason');
      localStorage.removeItem('providerService');
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen w-full relative flex flex-col items-center justify-center overflow-hidden bg-black py-10">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <img
          src={bgImg}
          alt="Background"
          className="w-full h-full object-cover blur-[2px] scale-110 opacity-60"
        />
        <div className="absolute inset-0 bg-black/40"></div>
      </div>

      <div className="z-10 flex flex-col items-center w-full px-6 max-w-xl">
        <div className="mb-2">
          <img src={logo} alt="Sawah Logo" className="h-24 md:h-32 object-contain" />
        </div>

        <div className="w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-[40px] p-10 shadow-2xl flex flex-col items-center text-center relative overflow-hidden">

          <p className="text-white text-xl font-medium mb-8 tracking-wide">Welcome To Egypt</p>

          {/* Icon */}
          <div className="mb-6 relative">
            <div className={`w-24 h-24 flex items-center justify-center bg-white/5 rounded-full backdrop-blur-sm border border-white/10 ${isRejected ? 'border-red-500/50' : isApproved ? 'border-green-500/50' : ''}`}>
              {isRejected ? (
                <i className="fa-solid fa-circle-xmark text-5xl text-red-500 animate-pulse"></i>
              ) : isApproved ? (
                <i className="fa-solid fa-circle-check text-5xl text-green-500 animate-bounce"></i>
              ) : (
                <i className="fa-solid fa-hourglass-half text-5xl text-white animate-pulse"></i>
              )}
            </div>
          </div>

          <h1 className={`text-2xl md:text-3xl font-bold mb-4 ${isRejected ? 'text-red-200' : isApproved ? 'text-green-200' : 'text-[#E5E7EB]'}`}>
            {isRejected ? 'Application Rejected' : isApproved ? 'Application Approved!' : 'Application Submitted Successfully!'}
          </h1>

          <p className="text-white/80 text-lg max-w-md mb-8 leading-relaxed">
            {isRejected
              ? 'We regret to inform you that your application has been rejected after review.'
              : isApproved
                ? 'Congratulations! Your application has been approved. You can now start using Sawah.'
                : 'Thank you for registering with Sawah! Your provider application is now under review.'}
          </p>

          {/* Info Box / Rejection Reason */}
          <div className={`w-full ${isRejected ? 'bg-red-500/10 border-red-500/30' : isApproved ? 'bg-green-500/10 border-green-500/30' : 'bg-[#1E293B]/60 border-white/10'} backdrop-blur-md border rounded-2xl p-6 mb-10 shadow-inner`}>
            {isRejected ? (
              <>
                <h3 className="text-xl font-bold text-red-400 mb-3">Reason for Rejection:</h3>
                <p className="text-red-100 text-sm leading-relaxed italic">
                  "{rejectionReason || 'No specific reason provided. Please contact support for more information.'}"
                </p>
              </>
            ) : isApproved ? (
              <>
                <h3 className="text-xl font-bold text-green-400 mb-3">Welcome Aboard!</h3>
                <p className="text-green-100 text-sm leading-relaxed">
                  Your profile is now active. You can receive requests and provide your services to tourists.
                </p>
              </>
            ) : (
              <>
                <h3 className="text-xl font-bold text-[#94A3B8] mb-3">What's Next?</h3>
                <p className="text-[#CBD5E1] text-sm leading-relaxed">
                  Our team will review your application details, verification documents, and language skills.
                  You will receive a notification within 24-48 business hours.
                </p>
              </>
            )}
          </div>

          {/* Status Indicator */}
          <div className="flex items-center gap-3 mb-10">
            <div className="relative flex items-center justify-center">
              <div className={`absolute w-4 h-4 rounded-full animate-ping opacity-75 ${isRejected ? 'bg-red-500' : isApproved ? 'bg-green-500' : 'bg-white'}`}></div>
              <div className={`relative w-3 h-3 rounded-full shadow-lg ${isRejected ? 'bg-red-600' : isApproved ? 'bg-green-600' : 'bg-white'}`}></div>
            </div>
            <p className="text-white text-xl font-semibold tracking-wide">
              Status: <span className={`font-bold uppercase ${isRejected ? 'text-red-400' : isApproved ? 'text-green-400' : 'text-white/90'}`}>
                {status.replace('_', ' ')}
              </span>
            </p>
          </div>

          <button
            onClick={handleAction}
            className={`w-full max-w-xs ${isApproved ? 'bg-green-600 hover:bg-green-700' : 'bg-gradient-to-r from-[#4B698B] to-[#2F5585]'} border border-white/20 rounded-2xl py-4 text-white font-semibold transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg`}
          >
            {isApproved ? 'Go to Home' : 'Back to Login'}
          </button>
        </div>
      </div>
    </div>
  );
}

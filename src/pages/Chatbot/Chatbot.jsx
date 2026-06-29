import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import API_BASE_URL from '../../apiConfig';
import bgImage from '../../assets/chatbot_bg.jpg';
import AuthImage from '../../components/AuthImage/AuthImage';

/* Render inline markdown: **bold** and *italic* → React elements (no raw HTML). */
function renderInline(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    let m = part.match(/^\*\*([\s\S]+)\*\*$/);
    if (m) return <strong key={i} className="font-bold text-white">{m[1]}</strong>;
    m = part.match(/^\*([\s\S]+)\*$/);
    if (m) return <em key={i}>{m[1]}</em>;
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

/* Lightweight markdown for bot replies: bold, bullet lists, line breaks. */
function FormattedMessage({ text }) {
  if (!text) return null;
  const lines = String(text).split(/\n/);
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const isBullet = /^\s*[*-]\s+/.test(line);
        if (isBullet) {
          return (
            <div key={i} className="flex gap-2">
              <span className="text-white/50 mt-0.5">•</span>
              <span>{renderInline(line.replace(/^\s*[*-]\s+/, ''))}</span>
            </div>
          );
        }
        if (!line.trim()) return null;
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export default function Chatbot() {
  const [userAvatar, setUserAvatar] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const isRTL = (i18n.language || '').toLowerCase().startsWith('ar');

  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const [editingConversationId, setEditingConversationId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const messagesEndRef = useRef(null);
  const pollingIntervalRef = useRef(null);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Fetch user profile image
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const response = await axios.get(`${API_BASE_URL}/api/v1/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        });
        const user = response.data.data || response.data;
        const rawImage = user.profilePictureUrl || user.image || user.imageUrl || user.profileImage || user.photo;
        if (rawImage) {
          let finalImageUrl = rawImage;
          if (!rawImage.startsWith('http')) {
            finalImageUrl = `${API_BASE_URL}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`;
          }
          setUserAvatar(finalImageUrl);
        }
      } catch (error) {
        console.error('Error fetching user data:', error);
      }
    };
    fetchUserData();
  }, []);

  const fetchConversations = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return [];

      const response = await axios.get(`${API_BASE_URL}/api/v1/chats/conversations`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'ngrok-skip-browser-warning': 'true',
        }
      });

      const raw = response.data?.data?.content ?? response.data?.data ?? response.data?.content ?? [];
      const fetchedConversations = Array.isArray(raw) ? raw : [];
      fetchedConversations.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setConversations(fetchedConversations);
      return fetchedConversations;
    } catch (error) {
      console.error("Error fetching conversations:", error);
      return [];
    }
  };

  // Fetch conversations on mount
  useEffect(() => {
    fetchConversations().then(fetchedConversations => {
      if (fetchedConversations.length > 0) {
        setActiveConversationId(fetchedConversations[0].id);
      }
    });
  }, []);

  // Fetch messages when active conversation changes
  useEffect(() => {
    // Always stop any ongoing polling when switching or clearing chats
    if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);

    if (!activeConversationId) {
      setMessages([]);
      return;
    }

    const fetchMessages = async () => {
      setMessages([]); // Clear old messages immediately
      setIsLoading(true);
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`${API_BASE_URL}/api/v1/chats/conversations/${activeConversationId}/messages`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          }
        });

        const raw = response.data?.data?.content ?? response.data?.data ?? response.data?.content ?? [];
        setMessages(Array.isArray(raw) ? raw : []);
      } catch (error) {
        console.error("Error fetching messages:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMessages();
  }, [activeConversationId]);

  // Polling function to check for new messages
  const startPolling = (conversationId) => {
    if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);

    pollingIntervalRef.current = setInterval(async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`${API_BASE_URL}/api/v1/chats/conversations/${conversationId}/messages`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          }
        });

        const rawPolled = response.data?.data?.content ?? response.data?.data ?? response.data?.content ?? [];
        const fetchedMessages = Array.isArray(rawPolled) ? rawPolled : [];
        setMessages(prevMessages => {
          // If a new message arrived, and it's from the bot, stop polling
          if (fetchedMessages.length > prevMessages.length) {
            const latestMsg = fetchedMessages[fetchedMessages.length - 1];
            if (latestMsg.sender !== 'TOURIST') {
              clearInterval(pollingIntervalRef.current);
            }
            return fetchedMessages;
          }
          return prevMessages; // Return previous reference to avoid unnecessary re-renders
        });
      } catch (error) {
        console.error("Error polling messages:", error);
      }
    }, 3000); // Poll every 3 seconds
  };

  // Clean up polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    };
  }, []);

  const handleSendMessage = async () => {
    if (inputValue.trim() === '' || isSending) return;

    const messageText = inputValue;
    setInputValue('');
    setIsSending(true);

    // Optimistically add message to UI
    const tempId = Date.now();
    const optimisticMessage = {
      id: tempId,
      sender: 'TOURIST',
      message: messageText,
      createdAt: new Date().toISOString(),
      conversationId: activeConversationId
    };
    setMessages(prev => [...prev, optimisticMessage]);

    try {
      const token = localStorage.getItem('token');
      const payload = {
        message: messageText,
      };

      if (activeConversationId) {
        payload.conversationId = activeConversationId;
      }

      const response = await axios.post(`${API_BASE_URL}/api/v1/chats/messages`, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          'ngrok-skip-browser-warning': 'true',
        }
      });

      const responseData = response.data.data;

      let targetConvId = activeConversationId;
      if (!targetConvId && responseData && responseData.conversationId) {
        targetConvId = responseData.conversationId;
        setActiveConversationId(targetConvId);
        // We created a new conversation, fetch the list again to update sidebar
        fetchConversations();
      }

      // Replace optimistic message with actual data from backend
      if (responseData) {
        setMessages(prev => Array.isArray(prev) ? prev.map(msg => msg.id === tempId ? { ...responseData, id: responseData.id || tempId } : msg) : []);
      }

      // Start polling for bot reply
      if (targetConvId) {
        startPolling(targetConvId);
      }

    } catch (error) {
      console.error("Error sending message:", error);
      // Remove optimistic message on failure
      setMessages(prev => prev.filter(msg => msg.id !== tempId));
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteConversation = async (id, e) => {
    e.stopPropagation(); // Prevent triggering active chat selection
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API_BASE_URL}/api/v1/chats/conversations/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'ngrok-skip-browser-warning': 'true',
        }
      });

      const newConversations = conversations.filter(c => c.id !== id);
      setConversations(newConversations);

      if (activeConversationId === id) {
        if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
        if (newConversations.length > 0) {
          setActiveConversationId(newConversations[0].id);
        } else {
          setActiveConversationId(null);
        }
      }
    } catch (error) {
      console.error("Error deleting conversation:", error);
    }
  };

  const handleEditStart = (conv, e) => {
    e.stopPropagation();
    setEditingConversationId(conv.id);
    setEditingTitle(conv.chatTitle || "New Conversation");
  };

  const handleEditCancel = (e) => {
    e.stopPropagation();
    setEditingConversationId(null);
    setEditingTitle('');
  };

  const handleEditSave = async (id, e) => {
    e.stopPropagation();
    if (!editingTitle.trim()) {
      handleEditCancel(e);
      return;
    }

    setIsSavingTitle(true);
    try {
      const token = localStorage.getItem('token');
      await axios.patch(`${API_BASE_URL}/api/v1/chats/conversations/${id}`, {
        chatTitle: editingTitle,
        title: editingTitle
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
          'ngrok-skip-browser-warning': 'true',
        }
      });

      // Update local state on success
      setConversations(prev => prev.map(c => c.id === id ? { ...c, chatTitle: editingTitle } : c));
    } catch (error) {
      console.error("Error updating conversation title:", error);
      // Optimistically update the UI even if it fails, so it doesn't look broken
      setConversations(prev => prev.map(c => c.id === id ? { ...c, chatTitle: editingTitle } : c));
    } finally {
      setEditingConversationId(null);
      setIsSavingTitle(false);
    }
  };

  const handleNewChat = () => {
    if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    setActiveConversationId(null);
    setMessages([]);
    setIsSidebarOpen(false);
  };

  // Format date helper
  const formatTime = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-black flex flex-col">
      {/* Blurred Background */}
      <div className="absolute inset-0 w-full h-full z-0 pointer-events-none">
        <img
          src={bgImage}
          alt="Background"
          className="w-full h-full object-cover blur-[8px] scale-110 opacity-60"
        />
      </div>

      <div className={`z-10 flex-grow flex flex-row ${isRTL ? 'nav-reactive-right' : 'nav-reactive'} h-screen relative`}>

        {/* Sidebar Overlay Backdrop */}
        {isSidebarOpen && (
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm z-20 transition-opacity"
            onClick={() => setIsSidebarOpen(false)}
          ></div>
        )}

        {/* Sidebar for Conversations — opens from the side away from the navbar */}
        <div
          className={`absolute top-0 h-full w-80 bg-[#0c0d12]/80 backdrop-blur-2xl flex flex-col shrink-0 shadow-2xl z-30 transition-transform duration-300 ease-in-out pt-10 ${
            isRTL ? 'left-0 border-r border-white/10' : 'right-0 border-l border-white/10'
          }`}
          style={{
            transform: isSidebarOpen
              ? 'translateX(0)'
              : isRTL
                ? 'translateX(-100%)'
                : 'translateX(100%)',
          }}
        >
          <div className="flex items-center justify-between px-6 pb-4 border-b border-white/10">
            <h3 className="text-white/80 text-lg font-semibold tracking-wider">{t('chatbot.chatMenu')}</h3>
            <button onClick={() => setIsSidebarOpen(false)} className="text-white/50 hover:text-white transition-colors">
              <i className="fa-solid fa-xmark text-xl"></i>
            </button>
          </div>

          <div className="p-6 pb-2">
            <button
              onClick={handleNewChat}
              className="w-full bg-gradient-to-r from-[#965C3F] to-[#C58A6A] hover:from-[#824e35] hover:to-[#b07b5e] text-white rounded-full py-3 px-4 flex items-center justify-center gap-3 transition-all duration-300 shadow-lg font-medium text-lg"
            >
              <i className="fa-solid fa-plus"></i>
              {t('chatbot.newChat')}
            </button>
          </div>

          <div className="flex-grow overflow-y-auto scrollbar-hide p-4 flex flex-col gap-2 mt-2">
            <h3 className="text-white/50 text-sm font-semibold mb-2 uppercase tracking-wider pl-2">{t('chatbot.historyTitle')}</h3>
            {conversations.length === 0 ? (
              <p className="text-white/40 text-center mt-4 italic">{t('chatbot.noRecentChats')}</p>
            ) : (
              conversations.map(conv => (
                <div
                  key={conv.id}
                  onClick={() => {
                    if (editingConversationId !== conv.id) {
                      setActiveConversationId(conv.id);
                    }
                  }}
                  className={`group relative flex items-center justify-between p-4 rounded-2xl cursor-pointer transition-all duration-300 ${activeConversationId === conv.id
                    ? 'bg-white/10 border-l-4 border-[#C58A6A] shadow-md'
                    : 'bg-transparent hover:bg-white/5 border-l-4 border-transparent'
                    }`}
                >
                  <div className="flex flex-col overflow-hidden pr-16 w-full">
                    {editingConversationId === conv.id ? (
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleEditSave(conv.id, e)}
                        onClick={(e) => e.stopPropagation()}
                        autoFocus
                        className="bg-black/40 border border-[#C58A6A]/50 text-white rounded px-2 py-1 outline-none text-sm w-full mb-1"
                        disabled={isSavingTitle}
                      />
                    ) : (
                      <span className={`truncate font-medium ${activeConversationId === conv.id ? 'text-white' : 'text-white/80 group-hover:text-white'}`}>
                        {conv.chatTitle || t('chatbot.newConversation')}
                      </span>
                    )}
                    <span className="text-white/40 text-xs mt-1">
                      {formatDate(conv.createdAt)}
                    </span>
                  </div>

                  <div className="absolute right-4 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all duration-200">
                    {editingConversationId === conv.id ? (
                      <>
                        <button
                          onClick={(e) => handleEditSave(conv.id, e)}
                          className="text-green-400 hover:text-green-300 p-1"
                          title="Save"
                          disabled={isSavingTitle}
                        >
                          {isSavingTitle ? <i className="fa-solid fa-spinner animate-spin text-sm"></i> : <i className="fa-solid fa-check text-sm"></i>}
                        </button>
                        <button
                          onClick={handleEditCancel}
                          className="text-red-400 hover:text-red-300 p-1"
                          title="Cancel"
                          disabled={isSavingTitle}
                        >
                          <i className="fa-solid fa-xmark text-sm"></i>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={(e) => handleEditStart(conv, e)}
                          className="text-white/40 hover:text-white transition-colors p-1"
                          title="Edit Title"
                        >
                          <i className="fa-solid fa-pen text-sm"></i>
                        </button>
                        <button
                          onClick={(e) => handleDeleteConversation(conv.id, e)}
                          className="text-white/40 hover:text-red-400 transition-colors p-1"
                          title="Delete Conversation"
                        >
                          <i className="fa-solid fa-trash text-sm"></i>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex-grow flex flex-col pt-10 pb-6 px-8 h-full overflow-hidden relative">

          {/* Header */}
          <div
            dir={isRTL ? 'rtl' : 'ltr'}
            className="flex items-center justify-between mb-10 pl-2 shrink-0 w-full"
          >
            <div className="flex items-center gap-4">
              <i className="fa-solid fa-atom text-white text-[40px] font-light opacity-90 drop-shadow-md"></i>
              <h1 className="text-4xl font-semibold text-white tracking-wide drop-shadow-md">
                {t('chatbot.title')}
              </h1>
            </div>

            <button
              onClick={() => setIsSidebarOpen(true)}
              className="w-12 h-12 rounded-full flex items-center justify-center bg-white/5 hover:bg-white/10 border border-white/10 transition-colors shadow-lg"
              title="Menu"
            >
              <i className="fa-solid fa-bars text-white/80 text-xl"></i>
            </button>
          </div>

          {/* Chat Messages Area */}
          <div className="flex-grow overflow-y-auto flex flex-col gap-6 pr-4 mb-6 pb-4" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            {isLoading && messages.length === 0 ? (
              <div className="flex justify-center items-center h-full">
                <i className="fa-solid fa-spinner animate-spin text-white text-3xl"></i>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-white/50 mt-10">
                <i className="fa-solid fa-message-dots text-6xl mb-4"></i>
                <p className="text-xl">{activeConversationId ? t('chatbot.noMessages') : t('chatbot.startConversation')}</p>
              </div>
            ) : (
              messages.map((msg, index) => {
                const isUser = msg.sender === 'TOURIST';
                return (
                  <div key={msg.id || index} className="w-full flex flex-col">
                    {!isUser ? (
                      // Bot Message
                      <div className="flex flex-col items-start w-full max-w-3xl">
                        <div className="flex items-start gap-4 w-full">
                          <div className="mt-2 text-white/80">
                            <i className="fa-solid fa-atom text-3xl drop-shadow-md"></i>
                          </div>
                          <div className="flex flex-col flex-grow">
                            <div className="bg-[#5c5c7d]/40 backdrop-blur-md border border-[#7a7a9c]/50 rounded-lg p-5 text-white/90 text-[17px] shadow-lg leading-relaxed">
                              <FormattedMessage text={msg.message} />
                            </div>
                            <span className="text-white/60 text-sm mt-2 self-end px-2">{formatTime(msg.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      // User Message
                      <div className="flex flex-col items-end w-full max-w-3xl self-end mt-4">
                        <div className="flex items-start gap-4 w-full">
                          <div className="flex flex-col flex-grow">
                            <div className="bg-[#4B698B]/20 backdrop-blur-md border border-[#C58A6A] rounded-lg p-5 text-white/90 text-[17px] shadow-lg leading-relaxed">
                              {msg.message}
                            </div>
                            <span className="text-white/60 text-sm mt-2 self-start px-2">{formatTime(msg.createdAt)}</span>
                          </div>
                          <div className="mt-2 w-10 h-10 rounded-full overflow-hidden flex-shrink-0 border border-white/20 shadow-lg bg-white/10 flex items-center justify-center">
                            <AuthImage
                              src={userAvatar}
                              alt="User Avatar"
                              className="w-full h-full object-cover"
                              placeholder={<i className="fa-solid fa-user text-white/50 text-xl"></i>}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="w-full rounded-[30px] p-8 bg-gradient-to-r from-[#965C3F]/70 via-[#706263]/60 to-[#4B698B]/70 backdrop-blur-2xl mt-auto flex-shrink-0">
            <p className="text-white/90 mb-4 text-xl ml-2 font-medium">{t('chatbot.askAnything')}</p>
            <div className="relative flex items-center">
              <input
                type="text"
                placeholder={t('chatbot.typePlaceholder')}
                className="w-full bg-white/20 backdrop-blur-md border border-white/30 rounded-full py-5 px-8 text-white placeholder-white/60 focus:outline-none focus:ring-1 focus:ring-white/50 text-lg shadow-inner"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                disabled={isSending}
              />
              <button
                onClick={handleSendMessage}
                disabled={isSending}
                className={`absolute right-4 w-12 h-12 rounded-full flex items-center justify-center transition-colors border border-white/20 ${isSending ? 'bg-black/20' : 'bg-[#8c9bab]/50 hover:bg-[#8c9bab]/70'}`}
              >
                {isSending ? (
                  <i className="fa-solid fa-spinner animate-spin text-white/80 text-lg"></i>
                ) : (
                  <i className="fa-solid fa-paper-plane text-white text-lg"></i>
                )}
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

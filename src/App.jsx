import './App.css'
import { useState, useEffect } from 'react'

import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from 'firebase/auth'

import { auth } from './firebase'

import Dashboard from './Dashboard'
import Residents from './Residents'
import MonthlyBills from './MonthlyBills'
import BillHistory from './BillHistory'
import Reports from './Reports'
import RateSettings from './RateSettings'
import Backup from './Backup'

import {
  LayoutDashboard,
  Receipt,
  Users,
  History,
  ChartColumn,
  Settings,
  Database,
  Menu,
  X,
  Droplets,
  Moon,
  Sun,
  ChevronRight,
  LogOut
} from 'lucide-react'

const navigation = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Monthly Bills', icon: Receipt },
  { name: 'Residents', icon: Users },
  { name: 'Bill History', icon: History },
  { name: 'Reports', icon: ChartColumn },
  { name: 'Rate Settings', icon: Settings },
  { name: 'Backup', icon: Database }
]

// Animated Loading Screen
function LoadingScreen() {
  return (
    <div className="loading-screen min-h-screen flex items-center justify-center overflow-hidden relative">

      <style>{`
        @keyframes ripple {
          0% { transform: scale(.7); opacity: .8; }
          100% { transform: scale(1.9); opacity: 0; }
        }

        @keyframes floatDrop {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes loadingBar {
          0% { transform: translateX(-110%); }
          100% { transform: translateX(320%); }
        }

        @keyframes dots {
          0% { content: ''; }
          33% { content: '.'; }
          66% { content: '..'; }
          100% { content: '...'; }
        }

        .loading-screen {
          background: radial-gradient(
            circle at center,
            #164b40 0%,
            #092d29 48%,
            #061c20 100%
          );
        }

        .loading-content {
          animation: fadeUp 1.2s ease-out;
        }

        .water-drop {
          animation: floatDrop 2s ease-in-out infinite;
        }

        .ripple {
          position: absolute;
          inset: 0;
          border: 1px solid rgba(224,189,111,.65);
          border-radius: 50%;
          animation: ripple 2.4s ease-out infinite;
        }

        .ripple-delay {
          animation-delay: 1.2s;
        }

        .loading-bar {
          animation: loadingBar 1.8s ease-in-out infinite;
        }

        .loading-dots::after {
          content: '';
          animation: dots 1.5s infinite;
        }

        @media(prefers-reduced-motion:reduce) {
          .water-drop,
          .ripple,
          .loading-bar,
          .loading-content {
            animation: none !important;
          }
        }
      `}</style>

      <div className="loading-content flex flex-col items-center text-center px-6">

        <div className="relative w-32 h-32 flex items-center justify-center mb-9">

          <div className="ripple" />
          <div className="ripple ripple-delay" />

          <div className="relative z-10 w-24 h-24 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-900 border border-amber-300/60 flex items-center justify-center shadow-2xl shadow-emerald-400/20 water-drop">

            <Droplets
              size={52}
              strokeWidth={1.5}
              className="text-amber-200"
            />

          </div>
        </div>

        <p className="text-amber-300 text-xs tracking-[0.45em] uppercase mb-4">
          Welcome To
        </p>

        <h1 className="text-white text-3xl md:text-4xl font-bold tracking-wide">
          Sri Sambodi
        </h1>

        <h2 className="text-amber-300 text-xl md:text-2xl font-semibold mt-2">
          Viharasthanaya
        </h2>

        <div className="w-16 h-px bg-amber-400/70 my-5" />

        <p className="text-emerald-100 text-sm md:text-base tracking-wider">
          Water Management System
        </p>

        <p className="text-emerald-200/60 text-xs mt-2 tracking-widest">
          MONARAGALA · SRI LANKA
        </p>

        <div className="w-52 max-w-full h-1 bg-white/10 rounded-full overflow-hidden mt-10">
          <div className="loading-bar h-full w-1/3 bg-gradient-to-r from-emerald-400 to-amber-300 rounded-full" />
        </div>

        <p className="text-emerald-100/70 text-xs mt-4 tracking-widest loading-dots">
          Preparing your system
        </p>

      </div>

      <p className="absolute bottom-6 text-emerald-100/40 text-xs tracking-wider text-center px-4">
        Sri Sambodi Viharasthanaya © 2026
      </p>

    </div>
  )
}


function App() {

  const [active, setActive] = useState('Dashboard')
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState(() => {
    return typeof window !== 'undefined' && localStorage.getItem('sriSambodiTheme') === 'dark' ? 'dark' : 'light'
  })
  const [waterAnimationEnabled, setWaterAnimationEnabled] = useState(() => {
    return typeof window !== 'undefined' && localStorage.getItem('waterAnimationEnabled') === 'true'
  })

  const [user, setUser] = useState(null)

  const [authLoading, setAuthLoading] = useState(true)
  const [showLoading, setShowLoading] = useState(true)

  const [loginError, setLoginError] = useState('')

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')


  // Save the selected theme on this device
  useEffect(() => {
    localStorage.setItem('sriSambodiTheme', theme)
  }, [theme])

  // Save the water animation preference on this device
  useEffect(() => {
    localStorage.setItem('waterAnimationEnabled', String(waterAnimationEnabled))
  }, [waterAnimationEnabled])

  // Minimum 4-second loading screen
  useEffect(() => {

    const timer = setTimeout(() => {
      setShowLoading(false)
    }, 4000)

    return () => clearTimeout(timer)

  }, [])


  // Firebase Authentication
  useEffect(() => {

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {

      const isAdmin =
        currentUser?.email === 'ramithaguruge@gmail.com' &&
        currentUser?.emailVerified

      const isTempleUser =
        currentUser?.email === 'temple123@srisambodi.app'

      if (currentUser && (isAdmin || isTempleUser)) {

        setUser(currentUser)
        setLoginError('')

      } else {

        setUser(null)

        if (currentUser) {

          signOut(auth)

          setLoginError(
            'Access denied. Unauthorized account.'
          )

        }

      }

      setAuthLoading(false)

    })

    return () => unsubscribe()

  }, [])


  // Username and Password Login
  const handleUsernameLogin = async (e) => {

    e.preventDefault()

    setLoginError('')

    if (!username.trim() || !password) {

      setLoginError(
        'Please enter your username and password.'
      )

      return
    }

    try {

      const email =
        `${username.trim().toLowerCase()}@srisambodi.app`

      await signInWithEmailAndPassword(
        auth,
        email,
        password
      )

      setPassword('')

    } catch (error) {

      console.error(error)

      setLoginError(
        'Invalid username or password. Please try again.'
      )

    }

  }


  // Google Login
  const handleGoogleLogin = async () => {

    setLoginError('')

    try {

      const provider = new GoogleAuthProvider()

      provider.setCustomParameters({
        prompt: 'select_account'
      })

      await signInWithPopup(auth, provider)

    } catch (error) {

      console.error(error)

      setLoginError(
        'Login failed. Please try again.'
      )

    }

  }


  // Logout
  const handleLogout = async () => {

    try {

      await signOut(auth)

      setActive('Dashboard')
      setMenuOpen(false)

      setUsername('')
      setPassword('')

    } catch (error) {

      console.error(error)

    }

  }


  const selectPage = (page) => {

    setActive(page)
    setMenuOpen(false)

  }


  // Loading Screen
  if (authLoading || showLoading) {

    return <LoadingScreen />

  }


  // Login Screen
  if (!user) {

    return (

      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4 sm:p-6">

        <div className="bg-white p-6 sm:p-8 md:p-10 rounded-2xl shadow-lg text-center max-w-md w-full">

          <div className="bg-emerald-50 text-emerald-700 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center mx-auto mb-5">

            <Droplets size={40} />

          </div>

          <h1 className="text-2xl font-bold text-slate-800">
            Sri Sambodi
          </h1>

          <p className="text-slate-500 mt-2">
            Water Management System
          </p>

          <div className="border-t border-slate-100 my-6 sm:my-7" />

          <p className="text-sm text-slate-600 mb-6">
            Sign in to manage monthly water bills and household records.
          </p>


          {/* Username Login Form */}

          <form
            onSubmit={handleUsernameLogin}
            className="space-y-4"
          >

            <div className="text-left">

              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Username
              </label>

              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                autoComplete="username"
                className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                required
              />

            </div>


            <div className="text-left">

              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Password
              </label>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete="current-password"
                className="w-full px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                required
              />

            </div>


            <button
              type="submit"
              className="w-full min-h-12 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white px-4 py-3 rounded-xl font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Login to System
            </button>

          </form>


          {/* Error Message */}

          {loginError && (

            <p
              role="alert"
              className="text-red-600 text-sm mt-4"
            >
              {loginError}
            </p>

          )}


          {/* Google Login */}

          <div className="flex items-center gap-3 my-5">

            <div className="flex-1 border-t border-slate-200" />

            <span className="text-xs text-slate-400">
              OR
            </span>

            <div className="flex-1 border-t border-slate-200" />

          </div>


          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full min-h-12 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-3 rounded-xl font-semibold transition"
          >
            Sign in with Google
          </button>


          <p className="text-xs text-slate-400 mt-8">
            Sri Sambodi Viharasthanaya
            <br />
            Monaragala, Sri Lanka
          </p>

        </div>

      </div>

    )

  }


  // Main Application
  return (

    <div className="app-shell relative isolate min-h-screen bg-slate-50 text-slate-800" data-theme={theme}>

      <style>{`
        @keyframes waterDropFall {
          0% { transform: translate3d(0, -30px, 0) rotate(0deg); opacity: 0; }
          8% { opacity: .42; }
          85% { opacity: .30; }
          100% { transform: translate3d(18px, 110vh, 0) rotate(12deg); opacity: 0; }
        }
        .water-animation-layer {
          position: fixed;
          inset: 0;
          z-index: 40;
          overflow: hidden;
          pointer-events: none;
          user-select: none;
        }
        .water-animation-drop {
          position: absolute;
          top: -24px;
          width: 9px;
          height: 16px;
          border-radius: 70% 30% 65% 35%;
          background: linear-gradient(145deg, rgba(255,255,255,.98), rgba(14,165,233,.62));
          border: 1px solid rgba(14,165,233,.22);
          box-shadow: 0 0 12px rgba(14,165,233,.32);
          animation: waterDropFall linear infinite;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .water-animation-drop { animation: none !important; display: none; }
        }
      `}</style>

      {waterAnimationEnabled && (
        <div className="water-animation-layer" aria-hidden="true">
          {Array.from({ length: 18 }, (_, index) => (
            <span
              key={index}
              className="water-animation-drop"
              style={{
                left: `${(index * 47 + 8) % 100}%`,
                animationDelay: `${-((index * 1.7) % 16)}s`,
                animationDuration: `${9 + (index % 5) * 2}s`,
                opacity: 0.58 + (index % 4) * 0.08
              }}
            />
          ))}
        </div>
      )}

      {/* Mobile Navigation Overlay */}

      {menuOpen && (

        <button
          type="button"
          aria-label="Close navigation menu"
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[1px] md:hidden"
          onClick={() => setMenuOpen(false)}
        />

      )}


      {/* Sidebar */}

      <aside
        id="main-navigation"
        className={`app-sidebar fixed inset-y-0 left-0 z-50 flex flex-col bg-white border-r border-slate-200 px-4 py-5 transition-transform duration-300 ease-in-out w-[min(82vw,280px)] md:w-56 lg:w-64 md:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >


        {/* Logo */}

        <div className="flex items-center justify-between gap-3 mb-8 px-1">

          <div className="flex items-center gap-3 min-w-0">

            <div className="bg-emerald-700 text-white p-3 rounded-xl shrink-0">
              <Droplets size={24} />
            </div>

            <div className="min-w-0">

              <h1 className="font-bold text-lg text-slate-800 truncate">
                Sri Sambodi
              </h1>

              <p className="text-xs text-slate-500 truncate">
                Water Management
              </p>

            </div>

          </div>


          <button
            type="button"
            className="md:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={21} />
          </button>

        </div>


        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 px-2">
          Main Menu
        </p>


        {/* Navigation */}

        <nav
          className="space-y-1 flex-1 overflow-y-auto"
          aria-label="Main navigation"
        >

          {navigation.map((item) => {

            const Icon = item.icon
            const isActive = active === item.name

            return (

              <button
                key={item.name}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => selectPage(item.name)}
                className={`w-full min-h-11 flex items-center gap-3 px-3 sm:px-4 py-3 rounded-xl text-sm font-medium transition text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >

                <Icon
                  size={19}
                  className="shrink-0"
                />

                <span className="truncate">
                  {item.name}
                </span>

                {isActive && (
                  <ChevronRight
                    size={16}
                    className="ml-auto shrink-0"
                  />
                )}

              </button>

            )

          })}

        </nav>


        {/* Temple Information */}

        <div className="mt-5 bg-emerald-50 rounded-xl p-3 sm:p-4">

          <Droplets
            className="text-emerald-700 mb-2"
            size={21}
          />

          <p className="text-sm font-semibold text-emerald-900">
            Sri Sambodi Viharasthanaya
          </p>

          <p className="text-xs text-emerald-700 mt-1">
            Monaragala, Sri Lanka
          </p>

        </div>

      </aside>


      {/* Main Content */}

      <main className="app-main relative z-30 min-h-screen md:ml-56 lg:ml-64 min-w-0">


        {/* Header */}

        <header className="app-header min-h-[68px] sm:min-h-[76px] bg-white border-b border-slate-200 px-3 sm:px-5 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-30">

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">

            <button
              type="button"
              className="md:hidden inline-flex items-center justify-center min-w-10 min-h-10 rounded-xl text-slate-700 hover:bg-slate-100"
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
              aria-controls="main-navigation"
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={23} />
            </button>


            <div className="min-w-0">

              <h2 className="font-bold text-base sm:text-lg text-slate-800 truncate">
                {active}
              </h2>

              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Sri Sambodi Viharasthanaya
              </p>

            </div>

          </div>


          {/* User Profile and Logout */}

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">

            <div
              className="w-9 h-9 sm:w-10 sm:h-10 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center font-bold overflow-hidden shrink-0"
              title={user.displayName || user.email || 'Signed in user'}
            >

              {user.photoURL ? (

                <img
                  src={user.photoURL}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />

              ) : 'S'}

            </div>


            <button
              type="button"
              onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-pressed={theme === 'dark'}
              title={theme === 'light' ? 'Dark mode' : 'Light mode'}
              className="min-h-10 px-2.5 sm:px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark-theme-control text-sm font-semibold flex items-center gap-2 transition"
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              <span className="hidden sm:inline">{theme === 'light' ? 'Dark' : 'Light'} Mode</span>
            </button>

            <button
              type="button"
              onClick={() => setWaterAnimationEnabled((enabled) => !enabled)}
              aria-pressed={waterAnimationEnabled}
              title={waterAnimationEnabled ? 'Turn off water animation' : 'Turn on water animation'}
              className={`min-h-10 px-2.5 sm:px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition ${
                waterAnimationEnabled
                  ? 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Droplets size={16} />
              <span className="hidden sm:inline">
                Water FX {waterAnimationEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-10 px-2.5 sm:px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-sm font-semibold flex items-center gap-2 transition"
            >

              <LogOut size={16} />

              <span>
                Logout
              </span>

            </button>

          </div>

        </header>


        {/* Page Content */}

        <div className="app-page-content w-full max-w-[1600px] mx-auto p-3 sm:p-5 lg:p-8 min-w-0">

          {active === 'Dashboard' && (

            <Dashboard
              onAddReading={() => selectPage('Monthly Bills')}
              onViewHistory={() => selectPage('Bill History')}
            />

          )}

          {active === 'Residents' && <Residents />}

          {active === 'Monthly Bills' && <MonthlyBills />}

          {active === 'Bill History' && <BillHistory />}

          {active === 'Reports' && <Reports />}

          {active === 'Rate Settings' && <RateSettings />}

          {active === 'Backup' && <Backup />}

        </div>

      </main>

    </div>

  )

}

export default App
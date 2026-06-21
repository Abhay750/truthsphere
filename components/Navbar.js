const Navbar = () => {
  return (
    <>
        <nav className="bg-white border-b sticky top-0 z-50 shadow-sm">
  <div className="max-w-7xl mx-auto px-6">
    <div className="flex items-center justify-between h-16">

      {/* Logo */}
      <div className="flex items-center gap-2">
        <span className="text-2xl font-bold text-blue-600">
          TruthSphere
        </span>
      </div>

      {/* Desktop Menu */}
      {/* <div className="hidden md:flex items-center gap-8">
        <a
          href="/"
          className="font-medium text-gray-700 hover:text-blue-600 transition"
        >
          Home
        </a>

        <a
          href="/category/ai"
          className="font-medium text-gray-700 hover:text-blue-600 transition"
        >
          AI
        </a>

        <a
          href="/category/technology"
          className="font-medium text-gray-700 hover:text-blue-600 transition"
        >
          Technology
        </a>

        <a
          href="/category/startups"
          className="font-medium text-gray-700 hover:text-blue-600 transition"
        >
          Startups
        </a>

        <a
          href="/category/cybersecurity"
          className="font-medium text-gray-700 hover:text-blue-600 transition"
        >
          Cyber Security
        </a>
      </div> */}

      {/* Right Side */}
      <div className="flex items-center gap-4">

        <a href="/search">
  <button className="px-4 py-2 border rounded-lg hover:bg-gray-100">
    Search
  </button>
</a>

        <a
          href="/admin"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
        >
          Admin
        </a>

      </div>
    </div>
  </div>
</nav>
    </>
  )
}

export default Navbar
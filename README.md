# Kimaya Gynec and Fertility Center — Landing Page

Modular, maintainable static landing page for Kimaya Gynec and Fertility Center. Built on Bootstrap 5 and jQuery with clean component architecture.

## Tech stack

- Plain HTML5 / CSS3 / ES6 JavaScript (No framework required)
- Bootstrap 5 grid & utilities
- jQuery 3.7.1
- WOW.js, Slick Slider, Waypoints, CounterUp, Feather Icons

## Running locally

Requires [Node.js](https://nodejs.org/).

```bash
npm install
npm start
```

Serves the site at [http://localhost:3000](http://localhost:3000).

## Generating and deploying

```bash
npm run generate   # rebuild campaign pages from index.html + components/ + data/treatments.json
npm run build      # verify pages and build dist/ (the only folder Vercel serves)
npm run preview    # build and serve dist/ at http://127.0.0.1:4000
```

See [MIGRATION.md](MIGRATION.md) for the Vercel setup, the integration policy and how to add landing pages.

## Project Structure

```
kimaya-landing-page/
│
├── index.html                # Main composition root document
│
├── components/               # Modular UI components
│   ├── header/               # Header HTML, CSS
│   ├── hero/                 # Hero banner HTML, CSS
│   ├── about/                # About Us section HTML, CSS
│   ├── partners/             # Partner logos section HTML, CSS
│   ├── how-it-works/         # 4-step process section HTML, CSS
│   ├── services/             # Fertility services section HTML, CSS
│   ├── why-choose-us/        # Advantages section HTML, CSS
│   ├── doctors/              # Specialists section HTML, CSS
│   ├── testimonials/         # Reviews carousel HTML, CSS
│   ├── blog/                 # Articles section HTML, CSS
│   ├── marquee/              # Infinite logo ticker HTML, CSS
│   └── footer/               # Site footer HTML, CSS
│
├── actions/                  # Centralized user action handlers
│   ├── navigation.js         # Mobile drawer & nav toggles
│   └── booking.js            # CTA booking action handlers
│
├── styles/                   # Global project stylesheets
│   ├── variables.css         # CSS design tokens & variables
│   └── global.css            # Project-wide style overrides
│
├── js/                       # Core application scripts
│   ├── app.js                # Component loader & plugin orchestrator
│   ├── theme.js              # Dark / light theme toggle
│   └── back-to-top.js        # Scroll-to-top progress circle
│
├── vendor/                   # Third-party vendor libraries
│   ├── css/                  # Vendor stylesheets
│   └── js/                   # Vendor JavaScript libraries
│
├── css/                      # Pre-compiled vendor theme CSS
├── fonts/                    # Icon font files
├── images/                   # Image assets
└── README.md
```

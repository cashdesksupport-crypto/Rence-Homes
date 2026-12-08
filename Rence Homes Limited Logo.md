# Rence Homes Limited — Logo Specification & Vector Asset

## Brand Identity Overview
* **Company Name:** Rence Homes Limited
* **Tagline:** Real Estate Redefined
* **Color Palette:**
  * **Primary Navy Blue:** `#054A81`
  * **Accent Forest Green:** `#148436`
  * **Outer Charcoal Ring:** `#252E35`
  * **Inner Slate Shadow:** `#1A2228`
  * **Background Off-White:** `#F2F3F0`

---

## Scalable Vector Graphic (SVG) Code
You can save the code below as a `.svg` file for infinite scalability across print and digital media.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
  <!-- Outer Circular Border -->
  <circle cx="500" cy="500" r="490" fill="#252E35" />
  <circle cx="500" cy="500" r="445" fill="#1A2228" />
  <circle cx="500" cy="500" r="425" fill="#F2F3F0" />

  <!-- House Icon -->
  <g transform="translate(500, 380)">
    <!-- Blue Roof & Walls -->
    <path d="M -195 20 L 0 -155 L 195 20 L 145 20 L 145 145 L 120 130 L 120 -5 L 0 -115 L -120 -5 L -120 130 L -145 145 L -145 20 Z" fill="#054A81" />
    
    <!-- Window (4 Panes) -->
    <g fill="#054A81">
      <rect x="-34" y="-44" width="30" height="30" />
      <rect x="4" y="-44" width="30" height="30" />
      <rect x="-34" y="-6" width="30" height="30" />
      <rect x="4" y="-6" width="30" height="30" />
    </g>

    <!-- Green Chevron Base -->
    <path d="M -145 145 L 0 42 L 145 145 L 145 172 L 0 72 L -145 172 Z" fill="#148436" />
  </g>

  <!-- Typography -->
  <text x="500" y="680" font-family="'Montserrat', 'Arial', sans-serif" font-size="102" font-weight="800" fill="#054A81" text-anchor="middle" letter-spacing="2">
    RENCE HOMES
  </text>
  
  <text x="500" y="750" font-family="'Montserrat', 'Arial', sans-serif" font-size="56" font-weight="600" fill="#148436" text-anchor="middle" letter-spacing="18">
    LIMITED
  </text>
  
  <text x="500" y="802" font-family="'Montserrat', 'Arial', sans-serif" font-size="36" font-weight="500" fill="#148436" text-anchor="middle" letter-spacing="4">
    REAL ESTATE REDEFINED
  </text>
</svg>
```
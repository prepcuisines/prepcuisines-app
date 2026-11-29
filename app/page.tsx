import Link from 'next/link'
import Header from './Header'
import Footer from './Footer'
import WelcomeOfferPopup from './WelcomeOfferPopup'
import HomeBowlScroll from './HomeBowlScroll'

const CDN = 'https://cdn.shopify.com/s/files/1/0962/3348/8716/files'

const marqueeItems = [
  'We make things that work better',
  'Crafted to nourish',
  'Designed with intention',
  'Where freshness comes first',
  'Fuelling real gains',
]

const steps = [
  { num: '01', title: 'Choose your meal plan', desc: 'Tailored to your goals & lifestyle', image: `${CDN}/ChatGPT_Image_Jul_14_2026_07_49_45_PM.png` },
  { num: '02', title: 'We get cheffing & cooking', desc: 'Fresh ingredients, expert preparation', image: '/cheffing-cooking.jpg' },
  { num: '03', title: 'Heat, eat, enjoy & repeat', desc: 'Ready in minutes, savoured for longer', image: `${CDN}/Photoroom_20250304_051535.jpg` },
  { num: '04', title: 'Embrace the gains', desc: 'Feel the difference from day one', image: '/embrace-the-gains.jpg' },
]
const plans = [
  { tag: 'Popular', name: 'Lean & Clean', desc: 'High protein, low calorie meals designed to help you cut without sacrificing taste or energy.', image: `${CDN}/ground-beef-pepper-rice-bowl-683x1024.webp` },
  { tag: 'Best Value', name: 'Bulk & Build', desc: 'High calorie, muscle-building meals packed with clean carbs and quality protein to fuel serious gains.', image: `${CDN}/4BAF6F67-DE09-434C-8BF7-E92FB7F2040A.jpg` },
  { tag: 'New', name: 'Simply Balanced', desc: 'Nutritious, well-rounded meals for those who want to eat well, feel great, and maintain a healthy lifestyle.', image: `https://moqvizvlfqmehzhutzds.supabase.co/storage/v1/object/public/menu-images/ChatGPT%20Image%20Sep%201,%202026,%2006_09_24%20PM.png` },
]

const testimonials = [
  { quote: "Couldn't recommend these meals enough. They're delicious, filling, and make staying in a calorie deficit really easy. Delivery to Manchester has been great, everything arrives fresh and the convenience has been a huge help during a stressful time.", name: "Caolinn Murphy", role: 'Google review' },
  { quote: "I would recommend Prep Cuisines to anyone — it has been an absolute game changer for me and my family. Food and service is brilliant.", name: "Jack Tomlinson", role: 'Google review' },
  { quote: "Great service and really good food. Everything was packaged really well, was fresh, and made the week a lot easier. Definitely recommend.", name: "Grace Cure", role: 'Google review' },
  { quote: "This was my first time trying any meal prep service and so far I'm blown away. Prepcuisines completely won me over!", name: "Nagina Gulzar", role: 'Google review' },
  { quote: "Prepcuisines delivered the meals on time, boxed up well, tasted absolutely delicious. I will definitely be ordering again soon.", name: "Fasil Mahmood", role: 'Google review' },
  { quote: "Amazing food, full of flavour. Perfect prep for work — first time order and will definitely order again!", name: "Lee Wedgwood", role: 'Google review' },
  { quote: "Really yummy meals and so convenient. Will definitely use again!!!", name: "Emily Shakesby", role: 'Google review' },
  { quote: "A healthy and tasty range of food with plenty of choice. All meals are fresh and straightforward to prepare. I'll definitely be returning.", name: "Nahi A", role: 'Google review' },
  { quote: "Food quality and taste is great. As a type 2 diabetic with an extremely busy job, this prep service has been a game changer for me.", name: "Shahzia Akhtar", role: 'Google review' },
  { quote: "Great variety of meals, a healthy way to eat. The meals were delivered to our home — really impressed.", name: "Ruth Rosenau", role: 'Google review' },
  { quote: "I've been using Prep Cuisine since September and it's made life really easy for me.", name: "Siraaj Khalid", role: 'Google review' },
  { quote: "Really nice and affordable. Went to pick up from the shop and they were friendly — the food was freshly made. Would recommend!", name: "Japheth Benet", role: 'Google review' },
  { quote: "Lovely variety of foods and flavour, definitely recommend to anyone needing help on a fitness journey.", name: "Taz Gill", role: 'Google review' },
  { quote: "I've tried every meal prep service out there. Prepcuisines is the only one that actually tastes like real food. My macros have never been more on point.", name: 'Jack Tomlinson', role: '' },
  { quote: "Ordered for my son and in just 5 weeks he lost 6kg. Food quality is high and tastes amazing. Overall experience has been very positive.", name: 'Tam', role: '' },
  { quote: "Tried other options before but switched to prepcuisines because the food tastes unbelievable, is well priced and delivered conveniently. Really good options each week too and the portions are generous.", name: 'Theo', role: '' },
]

export default function Home() {
  const doubleMarquee = [...marqueeItems, ...marqueeItems]

  return (
    <div className="pc-wrap">
      <Header />

      <div className="pc-promo-strip">
        <div className="pc-promo-inner">
          <span className="pc-promo-tag">
            <span className="pc-dot" /> New Customers <span className="pc-dot" />
          </span>
          <span className="pc-promo-text">
            <span className="pc-promo-clause"><strong>40% off</strong> your first order</span>
            <span className="pc-promo-sep">·</span>
            <span className="pc-promo-clause">Then <strong>20% off</strong> your next 5 orders!</span>
          </span>
        </div>
      </div>

      {/* Hero — matches the current live draft: centered, HEAT / EAT & / ENJOY, no eyebrow, no trust bar */}
      <section className="pc-hero" id="pc-hero">
        <div className="pc-hero-bg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${CDN}/prepcuisines_8.png`} alt="" className="pc-hero-bg-img pc-hero-orig" />
          {/* Phone-only copy of the photo with the bowl taken out; the bowl is a separate element that lifts off on scroll (HomeBowlScroll). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hero-clean.jpg" alt="" id="pc-hero-clean" className="pc-hero-bg-img pc-hero-clean" />
        </div>
        <div className="pc-hero-overlay" />
        <div className="pc-hero-content">
          <h1 className="pc-hero-title">
            HEAT
            <em className="pc-hero-title-italic">EAT &amp;</em>
            <span className="pc-hero-title-line3">ENJOY</span>
          </h1>
          <p className="pc-hero-sub">
            Meal preps crafted by chefs, delivered to your door.
            Freshness isn&apos;t a feature — it&apos;s our promise. حلال
          </p>
          <div className="pc-hero-actions">
            <Link href="/menu" className="pc-btn-primary">View Menu &amp; Order Now</Link>
          </div>
          <div className="pc-hero-stats">
            <div>
              <span className="pc-stat-num">5<sup>★</sup></span>
              <span className="pc-stat-label">Avg. rating</span>
            </div>
            <div>
              <span className="pc-stat-num">1000<sup>+</sup></span>
              <span className="pc-stat-label">Meals weekly</span>
            </div>
          </div>
        </div>
        <div className="pc-hero-rule" />
      </section>

      {/* Trust bar removed — currently disabled on the live draft */}

      <div className="pc-marquee-section">
        <div className="pc-marquee-vignette" />
        <div className="pc-marquee-inner">
          <div className="pc-marquee-track">
            <div className="pc-mq-group">
              {doubleMarquee.map((text, i) => (
                <div className="pc-mq-item" key={i}>
                  <span className="pc-mq-text">{text}</span>
                  <span className="pc-mq-sep">◆</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Phone-only scroll story (desktop keeps the step cards below) */}
      <div className="pc-hs">
        {steps.map((step, i) => (
          <section className={`pc-hs-sec ${i % 2 === 0 ? 'cream' : 'olive'}`} id={`pc-hs${i + 1}`} key={step.num}>
            {i === 0 && <h2 className="pc-hs-head">How it works</h2>}
            <div className={`pc-hs-txt ${i % 2 === 0 ? 'l' : 'r'}`} data-s={i + 1}>
              <div className="pc-hs-num">{step.num}</div>
              <h2>{step.title}</h2>
              <p>{step.desc}</p>
            </div>
          </section>
        ))}
        {/* Finale: the bowl is lowered into a delivery box, the box is sealed and the offer is stuck on top.
            Two sticky layers (box behind the bowl, lid in front of it) so the bowl can sit between them. */}
        <section className="pc-hs-fin" id="pc-hs5">
          <div className="pc-hs-fin-back">
            <div className="pc-hs-pack">
              <div className="pc-hs-body"><div className="pc-hs-open" /></div>
            </div>
          </div>
          <div className="pc-hs-fin-mid">
            <div className="pc-hs-pack">
              <div className="pc-hs-mbowl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/bowl-hero.webp" alt="" />
              </div>
            </div>
          </div>
          <div className="pc-hs-fin-front">
            <div className="pc-hs-pack">
              <div className="pc-hs-flap fl" />
              <div className="pc-hs-flap fr" />
              <div className="pc-hs-tape"><span>prepcuisines · prepcuisines · prepcuisines · prepcuisines</span></div>
              <div className="pc-hs-label">
                <div className="a">Start your first delivery</div>
                <div className="b">40% OFF</div>
                <div className="d" />
                <div className="e"><em>+</em> 20% OFF</div>
                <div className="f">your next 5 orders</div>
              </div>
            </div>
            <div className="pc-hs-cta"><Link href="/menu" className="pc-btn-primary">Order now</Link></div>
            <div className="pc-hs-scroll" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v15M5 12.5l7 7 7-7" /></svg>
              <span>See what our community says about our meal preps</span>
            </div>
          </div>
        </section>
      </div>

      <section className="pc-how-section">
        <div className="pc-section-eyebrow centered">Simple &amp; seamless</div>
        <h2 className="pc-section-title" style={{ textAlign: 'center' }}>How to <em>Order</em></h2>
        <p className="pc-section-subtitle" style={{ textAlign: 'center' }}>Four effortless steps between you and your next great meal</p>
        <div className="pc-how-grid" style={{ marginTop: 56 }}>
          {steps.map((step) => (
            <div className="pc-how-card" key={step.num}>
              <div className="pc-how-badge">
                <span className="pc-how-badge-num">{step.num}</span>
                <span className="pc-how-badge-label">Step</span>
              </div>
              <div className="pc-how-img">
                {step.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={step.image} alt={step.title} />
                ) : (
                  <div className="pc-how-img-placeholder" />
                )}
              </div>
              <div className="pc-how-content">
                <h3 className="pc-how-title">{step.title}</h3>
                <p className="pc-how-desc">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="pc-plans-cta">
          <Link href="/menu" className="pc-plans-view-menu-btn">View Menu &amp; Order Now</Link>
        </div>
      </section>

      <section className="pc-testimonials-section">
        <div className="pc-section-eyebrow centered">Real customers. Real results.</div>
        <h2 className="pc-section-title" style={{ textAlign: 'center' }}>What our <em>community</em> says</h2>
        <div className="pc-testimonials-grid">
          {testimonials.map((t) => (
            <div className="pc-testimonial-card" key={`${t.name}-${t.role}-${t.quote.slice(0, 12)}`}>
              <div className="pc-testimonial-stars">
                {[...Array(5)].map((_, i) => <span className="pc-star" key={i}>★</span>)}
              </div>
              <p className="pc-testimonial-quote">&ldquo;{t.quote}&rdquo;</p>
              <div className="pc-testimonial-author">
                <div className="pc-testimonial-avatar">{t.name[0]}</div>
                <div>
                  <span className="pc-testimonial-name">{t.name}</span>
                  {t.role && <span className="pc-testimonial-role">{t.role}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="pc-plans-section">
        <div className="pc-section-eyebrow centered">Built for your goals</div>
        <h2 className="pc-section-title" style={{ textAlign: 'center' }}>Choose your <em>plan</em></h2>
        <p className="pc-section-subtitle" style={{ textAlign: 'center' }}>Every macro counted. Every meal crafted. You just eat.</p>
        <div className="pc-plans-grid">
          {plans.map((plan, i) => (
            <div className={`pc-plan-card ${i === 0 ? 'featured' : ''}`} key={plan.name}>
              <div className="pc-plan-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={plan.image} alt={plan.name} />
                <span className={`pc-plan-tag ${i !== 0 ? 'light' : ''}`}>{plan.tag}</span>
              </div>
              <div className="pc-plan-body">
                <div className="pc-plan-name">{plan.name}</div>
                <p className="pc-plan-desc">{plan.desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="pc-plans-cta">
          <Link href="/menu" className="pc-plans-view-menu-btn">View Menu</Link>
        </div>
      </section>

      <section className="pc-cta-section">
        <h2 className="pc-cta-title">Ready to start your <em>journey</em></h2>
        <p className="pc-cta-sub">Your first delivery is waiting. Premium meals, zero compromise.</p>
        <div className="pc-cta-actions">
          <Link href="/menu" className="pc-btn-primary">Get Started Today</Link>
        </div>
        <p className="pc-cta-note">No commitment · Skip any week</p>
      </section>
      <Footer />
      <WelcomeOfferPopup />
      <HomeBowlScroll />
    </div>
  )
}

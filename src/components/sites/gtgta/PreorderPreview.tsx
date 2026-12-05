import { ArrowUpRight, Check, Truck, X } from "lucide-react";
import { useState } from "react";
import { PhysicalOrderPreview } from "./PhysicalOrderPreview";
import styles from "./PreorderPreview.module.css";

const features = [
  "Digital Standard Edition",
  "’95 Grotti Cheetah",
  "Hawk and Little Morgan Revolvers",
  "Personalized Weapon Variants",
  "Vice City Styles",
  "Jason’s Safehouse Vehicles",
  "Ganado Retro Build",
  "Rideout Customs Mod Shop",
  "Sara’s Unisex Salon",
  "Shitzu Squalo",
  "Stock 305 Clothing Store",
  "’67 Vapid Dominator Buggy",
  "Electric Fang Tattoo Parlor",
  "One-Eyed Willie’s Mod Shop",
  "Goodtime Gear",
  "PTT Youngin$ Compound",
  "Classic Car Collection",
];

const editions = [
  {
    name: "Ultimate Edition",
    ultimate: true,
    storeUrl: "https://store.playstation.com/en-us/product/EP1004-PPSA01547_00-GTAVIULTIMATE001/",
  },
  {
    name: "Standard Edition",
    ultimate: false,
    storeUrl: "https://store.playstation.com/en-us/product/EP1004-PPSA01547_00-GTAVISTANDARD001/",
  },
];

const featuresPerPage = 6;
const featurePages = Array.from({ length: Math.ceil(features.length / featuresPerPage) }, (_, page) => page);

export function PreorderPreview({ title, onClose }: { title: string; onClose: () => void }) {
  const [featurePage, setFeaturePage] = useState(0);

  return (
    <>
      <header className={styles.header}>
        <h2 className="sr-only" id="dashboard-panel">{title}</h2>
        <div className={styles.featurePicker} role="group" aria-label="Feature pages">
          <span aria-hidden="true">Features</span>
          {featurePages.map((page) => {
            const first = page * featuresPerPage + 1;
            const last = Math.min(first + featuresPerPage - 1, features.length);
            return (
              <button
                key={page}
                type="button"
                aria-pressed={featurePage === page}
                aria-label={`Features ${first} through ${last}`}
                onClick={() => setFeaturePage(page)}
              >
                {first}–{last}
              </button>
            );
          })}
        </div>
        <button type="button" className={styles.close} aria-label="Close pre-order preview" onClick={onClose}>
          <X aria-hidden="true" size={22} />
        </button>
      </header>
      <div className={styles.comparison}>
        <div className={styles.editions}>
          {editions.map(({ name, ultimate, storeUrl }) => (
            <article
              key={name}
              className={styles.card}
              data-ultimate={ultimate || undefined}
            >
              <div className={styles.art} role="img" aria-label="Grand Theft Auto VI cover artwork">
                {ultimate && <span aria-hidden="true">Ultimate Edition</span>}
              </div>
              <div className={styles.body}>
                <p className={styles.gameTitle}>Grand Theft Auto VI</p>
                <h3 className={styles.editionTitle}>{name}</h3>
                <ul className={styles.features} role="list">
                  {features.map((feature, index) => {
                    const included = ultimate || index === 0;
                    const Icon = included ? Check : X;
                    return (
                      <li
                        key={feature}
                        data-excluded={!included || undefined}
                        data-other-page={Math.floor(index / featuresPerPage) !== featurePage || undefined}
                      >
                        <Icon aria-hidden="true" />
                        {!included && <span className="sr-only">Not included: </span>}
                        <span className={styles.feature}>{feature}</span>
                      </li>
                    );
                  })}
                </ul>
                <a className={styles.buy} href={storeUrl} target="_blank" rel="noopener noreferrer">
                  Buy Now<span className="sr-only"> · {name} on PlayStation Store (opens in a new tab)</span>
                  <span className={styles.buyIcons} aria-hidden="true">
                    <span className={styles.platform} />
                    <ArrowUpRight />
                  </span>
                </a>
              </div>
            </article>
          ))}
          <section className={styles.extras} aria-label="Physical version and upgrade">
            <article className={styles.card}>
              <div className={styles.extraArt} data-physical role="img" aria-label="PS5 physical game cover" />
              <div className={styles.body}>
                <h3 className={styles.extraTitle}>Physical (Code-in-Box) Version Available</h3>
                <p className={styles.extraDescription}>
                  Physical versions will only contain a download code inside the box. A disc will not be included in the box.
                </p>
                <p className={styles.extraDescription}>*While supplies last. See shipping details below.</p>
                <p className={styles.shipping}>
                  <Truck size={17} aria-hidden="true" />
                  <span>Estimated shipping time: 1–7 days, depending on shipping selection</span>
                </p>
                <PhysicalOrderPreview />
              </div>
            </article>
            <article className={styles.card}>
              <div className={styles.extraArt} data-upgrade role="img" aria-label="Ultimate Edition Upgrade artwork" />
              <div className={styles.body}>
                <h3 className={styles.extraTitle}>Upgrade to the Ultimate Edition</h3>
                <p className={styles.extraDescription}>
                  Purchased the game? Upgrade to the Ultimate Edition on PlayStation Store at any time.
                </p>
                <a
                  className={styles.buy}
                  href="https://store.playstation.com/en-us/product/EP1004-PPSA01547_00-ULTEDTIONUPGRADE/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Upgrade Now<span className="sr-only"> on PlayStation Store (opens in a new tab)</span>
                  <span className={styles.buyIcons} aria-hidden="true">
                    <span className={styles.platform} />
                    <ArrowUpRight />
                  </span>
                </a>
              </div>
            </article>
          </section>
          <article className={styles.card}>
            <div className={styles.extraArt} data-vintage role="img" aria-label="Vintage Vice City Pack cover artwork" />
            <div className={styles.body}>
              <h3 className={styles.extraTitle}>Vintage Vice City Pack</h3>
              <p className={styles.extraDescription}>
                Get unique benefits that flash back to when the neon burned brightest.
              </p>
              <a
                className={styles.buy}
                href="https://store.playstation.com/en-us/product/EP1004-PPSA01547_00-CONTENTPACK00001/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Buy Now<span className="sr-only"> · Vintage Vice City Pack on PlayStation Store (opens in a new tab)</span>
                <span className={styles.buyIcons} aria-hidden="true">
                  <span className={styles.platform} />
                  <ArrowUpRight />
                </span>
              </a>
            </div>
          </article>
        </div>
      </div>
    </>
  );
}

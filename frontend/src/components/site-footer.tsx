import { Link } from 'react-router-dom'

const copyrightYear = new Date().getFullYear()

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border/70 bg-muted/30">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr] lg:px-8">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <span className="size-1.5 rounded-full bg-primary-foreground" />
            </span>
            <span className="font-heading font-semibold tracking-[0.16em]">ACME</span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            A clear, considered catalog of everyday goods, useful gadgets, and specialist field
            equipment. Built on open standards and designed to get out of the way.
          </p>
        </div>

        <div>
          <h2 className="text-xs font-medium tracking-[0.16em] text-foreground uppercase">
            Collections
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            <li>
              <Link className="hover:text-foreground" to="/products?category=everyday-goods">
                Everyday Goods
              </Link>
            </li>
            <li>
              <Link className="hover:text-foreground" to="/products?category=vehicles-gadgets">
                Vehicles &amp; Gadgets
              </Link>
            </li>
            <li>
              <Link className="hover:text-foreground" to="/products?category=explosives-weapons">
                Explosives &amp; Weapons
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-medium tracking-[0.16em] text-foreground uppercase">
            Browse
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            <li>
              <Link className="hover:text-foreground" to="/products">
                Full catalog
              </Link>
            </li>
            <li>
              <Link className="hover:text-foreground" to="/products?sort=rating-desc">
                Highest rated
              </Link>
            </li>
            <li>
              <Link className="hover:text-foreground" to="/products?sort=price-asc">
                Lowest price
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {copyrightYear} ACME, Inc. All rights reserved.</p>
          <p>Product browsing · Product Catalog service</p>
        </div>
      </div>
    </footer>
  )
}

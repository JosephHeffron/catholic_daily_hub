import PageHeader from '@/components/PageHeader'
export const metadata = { title: 'Privacy — Catholic Daily Hub' }

export default function PrivacyPage() {
  return (
    <div>
      <PageHeader eyebrow="About" title="Privacy Policy" />
      <div className="longform">
        <p>
          We do not sell your personal data, and we use no advertising or outside analytics service.
          Any preferences are stored locally in your browser when possible. Our server keeps details
          about you only if you make an account.
        </p>
        <p>
          If you install the PWA and enable reminders (e.g., Angelus), notifications are scheduled
          on your device when supported. No personal data is transmitted to third parties for this
          feature.
        </p>
        <h2>Visit counts</h2>
        <p>
          To see which parts of the site are useful, we keep daily totals: how often each section
          was opened, how many visits began, roughly where they came from (such as Google or another
          site), and whether the screen was a phone&apos;s or larger. We also count how often each
          church&apos;s times are opened, how many parish searches are made and in which diocese,
          and how many sign-ins and saved quizzes there were.
        </p>
        <ul>
          <li>
            These are only totals. They hold no name, IP address or anything else about you, and
            can&apos;t show what any one person did. No cookie is used.
          </li>
          <li>
            Your browser remembers when you last opened a page, until you close the tab, so that one
            visit is counted once.
          </li>
          <li>
            Only the person who runs this site can see them. They are deleted after six months.
          </li>
          <li>
            If your browser sends &ldquo;Do Not Track&rdquo; or &ldquo;Global Privacy
            Control&rdquo;, the pages and churches you open aren&apos;t counted.
          </li>
        </ul>
        <h2>Accounts</h2>
        <p>
          You don&apos;t need an account: every page works without one. If you make one, we keep
          your username, your email address, your password in a scrambled form that nobody can read
          back, and the day you joined. Accounts are for people aged 13 or older.
        </p>
        <ul>
          <li>
            Only the person who runs this site can see your email address. It is used to send you a
            temporary password if you forget yours, and for nothing else.
          </li>
          <li>
            Your username can be shown to other visitors beside anything you choose to publish.
          </li>
          <li>
            If you take quizzes while signed in, we keep how you did, so your account page can show
            what you know best: for each subject, difficulty and book of the Bible, how many
            questions you have answered and whether your last 40 answers were right, and your daily
            scores for the last 30 days. No other visitor can see them.
          </li>
          <li>
            If you send in Mass times or a correction, we keep what you wrote, with your account, so
            the person who runs this site can check it and you can see whether it was used. It is
            removed 90 days after it is checked. Times that are used go on the site without your
            name.
          </li>
          <li>
            If you write on the question board, anyone can read it, with your username and the day.
            Your first one is read by the person who runs this site before it appears. You can
            delete what you wrote at any time. If you report something, only that person can see
            that it was reported; your name isn&apos;t shown.
          </li>
          <li>
            One cookie keeps you signed in for up to 30 days. It isn&apos;t used to follow you. To
            stop people guessing passwords, we count sign-in tries by IP address; each count expires
            within a day.
          </li>
          <li>
            Account data is stored with Upstash, the database service this site runs on. We
            don&apos;t share it with anyone else.
          </li>
          <li>
            You can delete your account at any time on your account page. That removes your
            username, email address and everything kept with your account. Mass times you sent in
            that are already on the site stay, since nothing in them is about you. Questions, posts
            and replies that others can see stay too, marked &ldquo;Deleted member&rdquo; instead of
            your name, so that conversations still make sense. If you don&apos;t want that, delete
            them before you delete your account.
          </li>
        </ul>
        <h2>Parish finder</h2>
        <p>
          If you choose &ldquo;Use my location&rdquo;, your browser asks first. The location is
          rounded to about a kilometre and sent once to our server to find nearby churches; it is
          not stored or logged, and it is sent in the request body, not the address. Only the
          diocese it is in is added to the daily totals above. ZIP code and city searches are looked
          up with OpenStreetMap&apos;s Nominatim service from our server, without your IP address.
        </p>
        <p>
          On the Mass and confession times pages, &ldquo;Near me&rdquo; keeps the location in your
          browser. It works out which dioceses are close by and asks us only for their churches.
        </p>
        <p>
          To prevent overuse, our server counts parish searches and lookups by IP address. Each
          count expires within an hour.
        </p>
        <p>
          To show Mass and confession times, our server reads the parish&apos;s public website and
          picks out the times. Nothing about you is sent. &ldquo;My parish&rdquo; is saved only in
          your browser (localStorage) and you can remove it at any time.
        </p>
      </div>
    </div>
  )
}

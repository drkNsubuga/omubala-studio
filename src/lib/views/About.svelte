<script lang="ts">
  import { about, aboutModel } from '../about';
  import { tunings } from '../instruments';
  import { dictionary, t } from '../i18n';

  interface Props {
    tr?: (key: string) => string;
  }
  let { tr = (k: string) => t(dictionary, 'en', k) }: Props = $props();

  const model = aboutModel(about, tunings);
</script>

<section class="about" aria-labelledby="about-title">
  <h2 id="about-title">{tr('about.title')}</h2>

  <p>{tr('about.intro')}</p>
  <p>{tr('about.singers')}</p>
  <p class="lg-draft" role="note">{tr('about.lgDraft')}</p>

  <h3>{tr('about.credits.title')}</h3>
  <p>{tr('about.dancers')}</p>
  <p>{tr('about.garments')}</p>
  <ul class="credits">
    {#each model.credits as credit (credit.name)}
      <li>
        {tr('about.creditLine')}
        <a href={credit.url} rel="noopener noreferrer" target="_blank"
          >{credit.name}</a
        >:
        {#each credit.packs as pack, i (pack.name)}
          <a href={pack.url} rel="noopener noreferrer" target="_blank"
            >{pack.name}</a
          >{i < credit.packs.length - 1 ? ` ${tr('about.and')} ` : ''}
        {/each}
        ({credit.licence}).
        <a
          href={`${import.meta.env.BASE_URL}${credit.licenceFile}`}
          target="_blank"
          rel="noopener noreferrer">{tr('about.licenceText')}</a
        >
      </li>
    {/each}
  </ul>

  <h3>{tr('about.review.title')}</h3>
  <p>{tr('about.review.intro')}</p>
  <ul class="tbc-data">
    {#each model.tbcKeys as key (key)}
      <li>{tr(key)}</li>
    {/each}
  </ul>

  {#if model.tbcInstrumentIds.length > 0}
    <ul class="tbc-badges">
      {#each model.tbcInstrumentIds as id (id)}
        <li>{id} <span class="badge">{tr('about.tuningUnderReview')}</span></li>
      {/each}
    </ul>
  {/if}

  {#if model.consultant}
    <h3>{tr('about.consultant')}</h3>
    <p class="consultant">{model.consultant}</p>
  {/if}

  <h3>{tr('about.future.title')}</h3>
  <p>{tr('about.future.intro')}</p>
  <ul class="future">
    {#each model.futureInstruments as name (name)}
      <li>{name}</li>
    {/each}
  </ul>

  <h3>{tr('about.privacy.title')}</h3>
  <p>{tr('about.privacy.body')}</p>
</section>
<style>
  .about {
    max-width: 40rem;
    margin: 0 auto;
    padding: 1rem;
  }
  .badge {
    font-size: 0.8em;
    padding: 0.1em 0.5em;
    border: 1px solid currentColor;
    border-radius: 999px;
  }
</style>

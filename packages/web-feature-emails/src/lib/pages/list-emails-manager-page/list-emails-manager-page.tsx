import { MouseEvent, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { XIcon } from 'lucide-react';
import { useGetAdminEmails } from '@skeleton/core-api';
import { AdminEmail } from '@skeleton/core-api-models';
import { useTranslation } from '@skeleton/core-translations';
import {
  BadgeStatus,
  Button,
  Card,
  CardDescription,
  CardTitle,
  SearchInput,
  SingleFacetFilter,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@skeleton/web-components';
import { LayoutContent, LayoutHeader, LayoutTopbar, useBreadcrumb } from '@skeleton/web-layout';
import { emailCategories, emailPreviewPath, emailsPath, matchesEmailSearch, useEmailCategoryLabel } from '../../shared';
import { useEmailsFilters } from './hooks/use-emails-filters';

/** The Brevo template the e-mail sends: its id, or that it is not created in Brevo yet. */
function TemplateCell({ email }: { email: AdminEmail }) {
  const { t } = useTranslation();
  return email.templateId ? (
    <span className="tabular-nums">#{email.templateId}</span>
  ) : (
    <BadgeStatus variant="neutral" dot={false} className="text-muted-foreground">
      {t('adminEmails.list.notInBrevo')}
    </BadgeStatus>
  );
}

/** One category's e-mails: its header and count, then a row per e-mail; a row opens its preview. */
function EmailsSection({ category, emails }: { category: string; emails: AdminEmail[] }) {
  const { t } = useTranslation();
  const categoryLabel = useEmailCategoryLabel();
  const navigate = useNavigate();
  const headingId = `emails-${category}`;

  // A click on a row opens the e-mail's preview; its link keeps its own click, and the end of a drag
  // over the row's text (to copy a template's name) opens nothing. Ctrl/Cmd or the middle button: a
  // new tab.
  const openRow = (email: AdminEmail, event: MouseEvent<HTMLTableRowElement>) => {
    if ((event.target as HTMLElement).closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    const href = emailPreviewPath(email.templateName);
    if (event.metaKey || event.ctrlKey || event.button === 1) {
      window.open(href, '_blank', 'noopener');
      return;
    }
    navigate(href);
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <h2 id={headingId} className="title-md text-foreground">
          {categoryLabel(category)}
        </h2>
        <span className="body-sm tabular-nums text-muted-foreground">
          {t('adminEmails.list.count', { count: emails.length })}
        </span>
      </div>
      <div className="overflow-hidden rounded-2xl bg-card outline outline-1 outline-offset-[-1px] outline-border-subtle">
        {/* Fixed widths: the columns of every category line up. */}
        <Table className="min-w-[960px] table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[22%]">{t('adminEmails.column.email')}</TableHead>
              <TableHead className="w-[16%]">{t('adminEmails.column.recipient')}</TableHead>
              <TableHead className="w-[28%]">{t('adminEmails.column.trigger')}</TableHead>
              <TableHead className="w-[12%]">{t('adminEmails.column.template')}</TableHead>
              <TableHead className="w-[22%]">{t('adminEmails.column.subject')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {emails.map((email) => (
              <TableRow
                key={email.templateName}
                className="cursor-pointer"
                onClick={(event) => openRow(email, event)}
                onAuxClick={(event) => openRow(email, event)}
              >
                <TableCell className="whitespace-normal">
                  <div className="flex flex-col items-start gap-0.5">
                    <Button
                      variant="link"
                      className="h-auto justify-start whitespace-normal p-0 text-left underline"
                      asChild
                    >
                      <Link to={emailPreviewPath(email.templateName)}>{email.title}</Link>
                    </Button>
                    <span className="break-all font-mono body-sm text-muted-foreground">{email.templateName}</span>
                  </div>
                </TableCell>
                <TableCell className="whitespace-normal body-sm">{email.recipient}</TableCell>
                <TableCell className="whitespace-normal body-sm text-muted-foreground">{email.trigger}</TableCell>
                <TableCell>
                  <TemplateCell email={email} />
                </TableCell>
                <TableCell className="whitespace-normal body-sm">
                  {email.subject ?? (
                    <span className="text-muted-foreground" title={t('adminEmails.list.subjectInBrevo')}>
                      -
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

/**
 * Every e-mail the backend sends, through Brevo, by category, each opening its preview. Filtered on a
 * category (kept in the address) and on a search of the title or template name.
 */
export function EmailsListManagerPage() {
  const { t } = useTranslation();
  const categoryLabel = useEmailCategoryLabel();
  const { data: emails, isLoading, error } = useGetAdminEmails();
  const categories = useMemo(() => emailCategories(emails ?? []), [emails]);
  const { category, setCategory, search, setSearch, clear, isFiltered } = useEmailsFilters(categories);

  const breadcrumbs = useBreadcrumb(
    [
      { label: t('adminEmails.breadcrumb.home'), to: '/' },
      { label: t('adminEmails.list.title'), to: emailsPath() },
    ],
    true,
  );

  const categoryOptions = categories.map((value) => ({
    value,
    label: categoryLabel(value),
    hint: t('adminEmails.list.count', {
      count: (emails ?? []).filter((email) => email.category === value).length,
    }),
  }));

  // The categories in the list's order, each with the e-mails left by the filters; empty ones dropped.
  const sections = useMemo(
    () =>
      categories
        .filter((value) => !category || value === category)
        .map((value) => ({
          category: value,
          emails: (emails ?? []).filter((email) => email.category === value && matchesEmailSearch(email, search)),
        }))
        .filter((section) => section.emails.length > 0),
    [emails, categories, category, search],
  );

  return (
    <div>
      <header className="sticky top-0 z-30">
        <LayoutTopbar breadcrumbs={breadcrumbs} />
      </header>
      <LayoutContent width="full">
        <LayoutHeader pageTitle={t('adminEmails.list.title')} pageDescription={t('adminEmails.list.description')} />

        {isLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : error ? (
          <Card className="gap-2 border-rose-200 px-6" role="alert">
            <CardTitle className="text-rose-700">{t('adminEmails.list.loadError')}</CardTitle>
            <CardDescription>{error.error}</CardDescription>
          </Card>
        ) : !emails?.length ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-card py-16 outline outline-1 outline-offset-[-1px] outline-border-subtle">
            <p className="title-md text-foreground">{t('adminEmails.list.empty')}</p>
            <p className="body text-muted-foreground">{t('adminEmails.list.emptyDescription')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                label={t('adminEmails.list.search')}
                value={search}
                onValueChange={setSearch}
                className="h-8"
              />
              <SingleFacetFilter
                title={t('adminEmails.list.category')}
                value={category}
                options={categoryOptions}
                onChange={setCategory}
              />
              {isFiltered && (
                <Button variant="ghost" className="h-8 px-2 lg:px-3" onClick={clear}>
                  {t('collection.toolbar.reset')}
                  <XIcon className="ml-1 size-4" />
                </Button>
              )}
            </div>

            {sections.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl bg-card py-16 outline outline-1 outline-offset-[-1px] outline-border-subtle">
                <p className="title-md text-foreground">{t('adminEmails.list.noMatch')}</p>
                <p className="body text-muted-foreground">{t('adminEmails.list.noMatchDescription')}</p>
              </div>
            ) : (
              sections.map((section) => (
                <EmailsSection key={section.category} category={section.category} emails={section.emails} />
              ))
            )}
          </div>
        )}
      </LayoutContent>
    </div>
  );
}

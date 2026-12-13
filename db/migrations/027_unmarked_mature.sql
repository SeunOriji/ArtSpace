-- Staff can mark work that should have been marked Mature (Terms 5.3). Adds the report reason and the record of it.
alter table reports drop constraint reports_category_check;
alter table reports add constraint reports_category_check check (category in (
  'threats', 'doxxing', 'intimate_images', 'sexual_coercion', 'stalking', 'child_safety',
  'harassment', 'hate', 'impersonation', 'fraud', 'copyright', 'unmarked_mature', 'other'));

alter table moderation_actions drop constraint moderation_actions_action_check;
alter table moderation_actions add constraint moderation_actions_action_check check (action in (
  'content_removed', 'limited', 'suspended', 'removed', 'reinstated', 'marked_mature'));

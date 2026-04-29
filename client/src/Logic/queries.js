import { useQuery } from "@tanstack/react-query";
import axios from "axios";
// import W3CLanguagesList from "../resources/RFC-5646.json";
// import W3CSupportedLangsList from "../resources/RFC-5646_supported.json";
import smartcatLanguages from "../resources/languages.json";
import smartcatLanguagesSupported from "../resources/languagesSupported.json";
import CountriesList from "../resources/countries.json";

export function useUser() {
  return useQuery(["user"], async () => {
    return await axios
      .get("/api/users/authenticate", {
        params: {
          dateNow: new Date().toISOString(),
        },
      })
      .then((res) => {
        return res.data.user;
      });
  });
}

export function useProfile() {
  const { data: user } = useUser();

  return useQuery(
    ["profile"],
    async () => {
      return await axios
        .get("/api/profiles/", {
          params: {
            user: user._id,
          },
        })
        .then((res) => res.data[0]);
    },
    {
      enabled: !!user?._id,
    }
  );
}

export function useCompany() {
  const { data: user } = useUser();

  return useQuery(
    ["company"],
    async () => {
      return await axios.get("/api/companies/find").then((res) => res.data);
    },
    {
      enabled: !!user?.isAuthenticated,
    }
  );
}

export function useW3CLanguages() {
  const w3cLanguageOptions = smartcatLanguages.map((lang) => ({
    name: lang.Name,
    _id: lang.Tag,
  }));

  return useQuery(["w3c_languages"], async () => {
    return w3cLanguageOptions;
  });
}

export function useW3CSupportedLangs() {
  const w3cAILangsOptions = smartcatLanguagesSupported.map((lang) => ({
    name: lang.Name,
    _id: lang.Tag,
  }));

  return useQuery(["w3c_AI_supported"], async () => {
    return w3cAILangsOptions;
  });
}

export function useCountries() {
  const countryOptions = CountriesList;

  return useQuery(["countries"], async () => {
    return countryOptions;
  });
}

export function useMembers() {
  const { data: user } = useUser();

  return useQuery(
    ["members"],
    async () => {
      return await axios.get("/api/companies/members").then((res) => res.data);
    },
    {
      enabled: !!user?.isAuthenticated,
    }
  );
}

export function useMembersList() {
  const { data: company } = useCompany();

  return useQuery(["membersList", company?._id], async () => {
    return await axios
      .get("/api/companies/members_list")
      .then((res) => res.data);
  });
}

export function useGlobalValues() {
  const { data: company } = useCompany();

  return useQuery(["globalValues", company?._id], async () => {
    return await axios.get("/api/globalvalues/find").then((res) => res.data);
  });
}

export function useMember() {
  const { data: profile } = useProfile();
  const { data: company } = useCompany();

  const fetchMemberData = async () => {
    const params = {
      companyId: company?._id,
      profileID: profile?._id,
    };

    const response = await axios.get("/api/members/member", { params });
    return response.data;
  };

  return useQuery(["member", profile?._id], fetchMemberData, {
    enabled: !!profile?._id && !!company?._id,
  });
}
